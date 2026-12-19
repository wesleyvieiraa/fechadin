import { EtapaConversa, type RascunhoOrcamento, StatusMidia, TarefaIa, TipoMidia } from "@fechadin/shared";
import { and, eq, inArray } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { conversas, empresaConfiguracoes, mensagens } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import * as IaUsoUtil from "../../integracoes/ia/ia-uso.util";
import * as IaUtil from "../../integracoes/ia/ia.util";
import { ErroApi } from "../../utils/erros";
import * as OrcamentoArquivoUtil from "../orcamentos/orcamento-arquivo.util";
import * as OrcamentoUtil from "../orcamentos/orcamento.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as ComandoUtil from "./comando.util";
import * as ConversaTextoUtil from "./conversa-texto.util";
import type { MensagemPendente } from "./conversa.util";
import * as EntradaIaUtil from "./entrada-ia.util";
import * as MensagemUtil from "./mensagem.util";
import * as RascunhoUtil from "./rascunho.util";

/** Texto curto e sem arquivo costuma ser cumprimento: não vale avisar que o orçamento está sendo montado. */
const MINIMO_TEXTO_AVISO = 40;

type Conversa = typeof conversas.$inferSelect;

/** O que é respondido e, quando muda, como a conversa fica. */
type Desfecho = {
    resposta: string;
    estado?: Pick<Conversa, "etapa" | "rascunho" | "orcamento_id">;
};

type Base = { rascunho: RascunhoOrcamento; orcamento_id: string | null };

/** Põe em cada item a foto que mostra ele; sem resposta da IA, o rascunho segue sem fotos. */
const associarImagens = async (
    empresaId: string,
    rascunho: RascunhoOrcamento,
    imagens: EntradaIaUtil.Midia[],
): Promise<RascunhoOrcamento> => {
    const fotos = imagens.filter(({ tipo }) => tipo === TipoMidia.IMAGEM);

    if (fotos.length === 0 || rascunho.itens.length === 0) {
        return rascunho;
    }

    const lista = rascunho.itens.map(({ descricao }, i) => `${i + 1}. ${EntradaIaUtil.proteger(descricao)}`);
    const conteudos = await EntradaIaUtil.carregarImagens(fotos);
    const classificacao = await IaUtil.executar(
        TarefaIa.CLASSIFICACAO_IMAGEM,
        { texto: `<itens>\n${lista.join("\n")}\n</itens>`, imagens: conteudos },
        { empresa_id: empresaId },
    ).catch(() => ({ imagens: [] }));

    const buscarChave = (posicao: number) => {
        const escolhida = classificacao.imagens.find(({ tipo, item }) => tipo === "foto" && item === posicao);

        return escolhida && fotos[escolhida.imagem - 1]?.chave;
    };

    return {
        ...rascunho,
        itens: rascunho.itens.map((item, i) => ({ ...item, imagem_chave: buscarChave(i + 1) ?? item.imagem_chave })),
    };
};

/** Pergunta o que falta ou mostra o resumo, conforme o rascunho. */
const apresentar = ({ rascunho, orcamento_id }: Base, avisos: string[]): Desfecho => {
    const completo = RascunhoUtil.estaCompleto(rascunho);

    return {
        resposta: completo
            ? ConversaTextoUtil.montarResumo(rascunho, avisos)
            : ConversaTextoUtil.montarPergunta(rascunho, avisos),
        estado: {
            rascunho,
            orcamento_id,
            etapa: completo ? EtapaConversa.AGUARDANDO_CONFIRMACAO : EtapaConversa.AGUARDANDO_DADOS,
        },
    };
};

/** Resposta ao que não é pedido: repete o rascunho em andamento ou explica como pedir. */
const orientar = ({ rascunho, orcamento_id }: Conversa, avisos: string[]): Desfecho => {
    return rascunho
        ? apresentar({ rascunho, orcamento_id }, avisos)
        : { resposta: [...avisos, ConversaTextoUtil.AJUDA].join("\n\n") };
};

const extrair = async (conversa: Conversa, pendentes: MensagemPendente[]): Promise<Desfecho> => {
    const { empresa_id } = conversa;

    await db.transaction((transacao) => FuncionalidadeUtil.garantirCota(transacao, empresa_id));

    const imagens = EntradaIaUtil.selecionarImagens(pendentes);
    const ilegiveis = EntradaIaUtil.avisarIlegiveis(pendentes);
    const [padroes] = await db
        .select()
        .from(empresaConfiguracoes)
        .where(eq(empresaConfiguracoes.empresa_id, empresa_id));
    const dados = await IaUtil.executar(
        TarefaIa.EXTRACAO_ORCAMENTO,
        {
            texto: EntradaIaUtil.montarMensagens(pendentes),
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id },
    );

    if (!dados.tem_pedido || dados.itens.length === 0) {
        return orientar(conversa, ilegiveis);
    }

    const { rascunho, avisos } = RascunhoUtil.criar(dados, padroes ?? null);
    const comImagens = await associarImagens(empresa_id, rascunho, imagens);

    return apresentar({ rascunho: comImagens, orcamento_id: null }, [...ilegiveis, ...avisos]);
};

/** Versão atual do orçamento como rascunho; `null` quando ele não existe mais. */
const carregarOrcamento = async (empresaId: string, orcamentoId: string): Promise<Base | null> => {
    const conteudo = await OrcamentoUtil.buscarConteudoAtual(empresaId, orcamentoId);

    if (!conteudo) {
        return null;
    }

    const imagens = await OrcamentoArquivoUtil.herdar(db, {
        orcamento_id: orcamentoId,
        versao: conteudo.versao,
        itens: conteudo.itens,
    });

    return { rascunho: RascunhoUtil.criarDoConteudo(conteudo, imagens), orcamento_id: orcamentoId };
};

const editar = async (conversa: Conversa, pendentes: MensagemPendente[], base: Base): Promise<Desfecho | "gerar"> => {
    const { empresa_id } = conversa;

    await FuncionalidadeUtil.garantirGeracao(db, empresa_id);

    const imagens = EntradaIaUtil.selecionarImagens(pendentes);
    const ilegiveis = EntradaIaUtil.avisarIlegiveis(pendentes);
    const { intencao, operacoes } = await IaUtil.executar(
        TarefaIa.EDICAO_ORCAMENTO,
        {
            texto: EntradaIaUtil.montarEdicao(RascunhoUtil.descreverParaIa(base.rascunho), pendentes),
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id, orcamento_id: base.orcamento_id },
    );

    if (intencao === "novo_orcamento") {
        return extrair(conversa, pendentes);
    }

    if (intencao === "confirmar" && conversa.etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO) {
        return "gerar";
    }

    if (intencao !== "alterar" || operacoes.length === 0) {
        return orientar(conversa, ilegiveis);
    }

    if (base.orcamento_id) {
        await OrcamentoUtil.garantirEditavel(empresa_id, base.orcamento_id);
    }

    const { rascunho, avisos } = RascunhoUtil.editar(base.rascunho, operacoes);
    const comImagens = await associarImagens(empresa_id, rascunho, imagens);

    return apresentar({ ...base, rascunho: comImagens }, [...ilegiveis, ...avisos]);
};

/** Resposta às mensagens, ou `gerar` quando elas confirmam o rascunho. */
const decidir = async (conversa: Conversa, pendentes: MensagemPendente[]): Promise<Desfecho | "gerar"> => {
    const comandos = pendentes.map(({ texto, midias }) => {
        return midias.length > 0 ? null : ComandoUtil.identificar(texto);
    });
    const { rascunho, orcamento_id } = conversa;

    if (comandos.at(-1) === "cancelar") {
        return rascunho
            ? {
                  resposta: ConversaTextoUtil.RASCUNHO_DESCARTADO,
                  estado: { etapa: EtapaConversa.LIVRE, rascunho: null, orcamento_id },
              }
            : orientar(conversa, []);
    }

    if (comandos.every((comando) => comando !== null)) {
        const confirmou = comandos.includes("confirmar") && conversa.etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO;

        return confirmou ? "gerar" : orientar(conversa, []);
    }

    if (!EntradaIaUtil.temConteudo(pendentes)) {
        return { resposta: ConversaTextoUtil.SEM_CONTEUDO };
    }

    const orcamentoGerado = orcamento_id ? await carregarOrcamento(conversa.empresa_id, orcamento_id) : null;
    const base = rascunho ? { rascunho, orcamento_id } : orcamentoGerado;

    return base ? editar(conversa, pendentes, base) : extrair(conversa, pendentes);
};

/** Copia as fotos para junto do orçamento, porque as da conversa são apagadas; a que já foi fica de fora. */
const fixarImagens = (empresaId: string, rascunho: RascunhoOrcamento): Promise<(string | null)[]> => {
    return Promise.all(
        rascunho.itens.map(async ({ imagem_chave }) => {
            if (!imagem_chave?.includes("/midias/")) {
                return imagem_chave;
            }

            const conteudo = await ArmazenamentoUtil.ler(imagem_chave).catch(() => null);

            return conteudo && ArmazenamentoUtil.enviarImagemOrcamento(empresaId, conteudo);
        }),
    );
};

const marcarRespondidas = async (transacao: Transacao, pendentes: MensagemPendente[]) => {
    const ids = pendentes.map(({ id }) => id);

    await transacao.update(mensagens).set({ processada_em: new Date() }).where(inArray(mensagens.id, ids));
};

/** Cria o orçamento ou a versão nova a partir do rascunho e deixa o PDF para enviar. */
const gerar = async (conversa: Conversa, pendentes: MensagemPendente[]) => {
    const { empresa_id, orcamento_id } = conversa;
    const rascunho = conversa.rascunho!;
    const dados = RascunhoUtil.converterParaOrcamento(rascunho);
    const imagens = await fixarImagens(empresa_id, rascunho);

    const salvar = async (transacao: Transacao) => {
        return orcamento_id
            ? {
                  orcamento_id,
                  orcamento_versao_id: await OrcamentoUtil.editar(transacao, empresa_id, orcamento_id, dados, imagens),
              }
            : OrcamentoUtil.criar(transacao, empresa_id, dados, imagens);
    };

    await db.transaction(async (transacao) => {
        const gerado = await salvar(transacao);

        await IaUsoUtil.vincularOrcamento(transacao, empresa_id, gerado.orcamento_id);
        await MensagemUtil.gravarSaida(transacao, {
            conversa_id: conversa.id,
            chave_envio: `${pendentes.at(-1)!.id}-documento`,
            orcamento_versao_id: gerado.orcamento_versao_id,
        });
        await transacao
            .update(conversas)
            .set({ etapa: EtapaConversa.LIVRE, rascunho: null, orcamento_id: gerado.orcamento_id })
            .where(and(eq(conversas.id, conversa.id), eq(conversas.empresa_id, empresa_id)));
        await marcarRespondidas(transacao, pendentes);
    });
};

/** Diz se vale avisar que o orçamento está sendo montado: só num trabalho novo e com o que ler. */
export const mereceAviso = (conversa: Conversa, pendentes: MensagemPendente[]): boolean => {
    const tamanho = pendentes.reduce((soma, { texto }) => soma + texto.length, 0);
    const temMidia = pendentes.some(({ midias }) => midias.some(({ status }) => status === StatusMidia.PRONTA));

    return !conversa.rascunho && (temMidia || tamanho >= MINIMO_TEXTO_AVISO);
};

/**
 * Responde às mensagens e atualiza a conversa numa transação só. O erro que a pessoa pode resolver vira resposta;
 * qualquer outro é lançado, com as mensagens ainda pendentes.
 */
export const responder = async (conversa: Conversa, pendentes: MensagemPendente[]) => {
    let desfecho: Desfecho | "gerar";

    try {
        desfecho = await decidir(conversa, pendentes);

        if (desfecho === "gerar") {
            return await gerar(conversa, pendentes);
        }
    } catch (erro) {
        if (!(erro instanceof ErroApi)) {
            throw erro;
        }

        desfecho = { resposta: erro.mensagens.join(" ") };
    }

    const { resposta, estado } = desfecho;

    await db.transaction(async (transacao) => {
        if (estado) {
            await transacao.update(conversas).set(estado).where(eq(conversas.id, conversa.id));
        }

        await MensagemUtil.gravarSaida(transacao, {
            conversa_id: conversa.id,
            chave_envio: `${pendentes.at(-1)!.id}-resposta`,
            texto: resposta,
        });
        await marcarRespondidas(transacao, pendentes);
    });
};
