import {
    EtapaConversa,
    type RascunhoConversa,
    type RascunhoOrcamento,
    StatusMidia,
    TarefaIa,
    TipoMidia,
} from "@fechadin/shared";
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
import * as ConversaUtil from "./conversa.util";
import type { MensagemPendente } from "./conversa.util";
import * as EntradaIaUtil from "./entrada-ia.util";
import * as MensagemUtil from "./mensagem.util";
import * as RascunhoConversaUtil from "./rascunho-conversa.util";
import * as RascunhoUtil from "./rascunho.util";

/** Texto curto e sem arquivo costuma ser cumprimento: não vale avisar que o orçamento está sendo montado. */
const MINIMO_TEXTO_AVISO = 40;

const ETAPAS_CONFIRMAVEIS: EtapaConversa[] = [EtapaConversa.AGUARDANDO_CONFIRMACAO, EtapaConversa.AGUARDANDO_RESPOSTA];

type Conversa = typeof conversas.$inferSelect;

type Estado = Pick<Conversa, "etapa" | "rascunhos">;

/** O que é respondido e, quando muda, como a conversa fica. */
type Desfecho = { resposta: string; estado?: Estado };

/** Posições, em `conversa.rascunhos`, do que a pessoa mandou gerar. */
type Confirmacao = { gerar: number[] };

/** O que vai na resposta além do resumo. */
type Falas = { avisos: string[]; pergunta: string | null };

const ESTADO_LIVRE: Estado = { etapa: EtapaConversa.LIVRE, rascunhos: [] };

/** O recado da IA abre a resposta, antes dos avisos do código. */
const montarFalas = (saida: { recado: string | null; pergunta: string | null }, avisos: string[]): Falas => {
    const recado = ConversaTextoUtil.prepararFala(saida.recado);

    return {
        avisos: recado ? [recado, ...avisos] : avisos,
        pergunta: ConversaTextoUtil.prepararFala(saida.pergunta),
    };
};

/** Põe em cada item a foto que mostra ele; sem resposta da IA, os rascunhos seguem sem fotos. */
const associarImagens = async (
    empresaId: string,
    rascunhos: RascunhoConversa[],
    imagens: EntradaIaUtil.Midia[],
): Promise<RascunhoConversa[]> => {
    const fotos = imagens.filter(({ tipo }) => tipo === TipoMidia.IMAGEM);
    // O mesmo item em mais de um orçamento entra uma vez, para a foto valer em todos.
    const descricoes = [
        ...new Set(rascunhos.flatMap(({ rascunho }) => rascunho.itens.map(({ descricao }) => descricao))),
    ];

    if (fotos.length === 0 || descricoes.length === 0) {
        return rascunhos;
    }

    const lista = descricoes.map((descricao, i) => `${i + 1}. ${EntradaIaUtil.proteger(descricao)}`);
    const conteudos = await EntradaIaUtil.carregarImagens(fotos);
    const classificacao = await IaUtil.executar(
        TarefaIa.CLASSIFICACAO_IMAGEM,
        { texto: `<itens>\n${lista.join("\n")}\n</itens>`, imagens: conteudos },
        { empresa_id: empresaId },
    ).catch(() => ({ imagens: [] }));

    const buscarChave = (descricao: string) => {
        const posicao = descricoes.indexOf(descricao) + 1;
        const escolhida = classificacao.imagens.find(({ tipo, item }) => tipo === "foto" && item === posicao);

        return escolhida && fotos[escolhida.imagem - 1]?.chave;
    };

    return rascunhos.map((aberto) => ({
        ...aberto,
        rascunho: {
            ...aberto.rascunho,
            itens: aberto.rascunho.itens.map((item) => ({
                ...item,
                imagem_chave: buscarChave(item.descricao) ?? item.imagem_chave,
            })),
        },
    }));
};

const definirEtapa = (rascunhos: RascunhoConversa[]): EtapaConversa => {
    return rascunhos.every(({ rascunho }) => RascunhoUtil.estaCompleto(rascunho))
        ? EtapaConversa.AGUARDANDO_CONFIRMACAO
        : EtapaConversa.AGUARDANDO_DADOS;
};

/** Pergunta o que falta ou mostra o resumo, conforme os rascunhos. */
const apresentar = (rascunhos: RascunhoConversa[], { avisos, pergunta }: Falas): Desfecho => {
    const etapa = definirEtapa(rascunhos);
    const completos = etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO;
    const faltas = () => {
        return [ConversaTextoUtil.montarPergunta(rascunhos, avisos), pergunta].filter(Boolean).join("\n\n");
    };

    return {
        resposta: completos ? ConversaTextoUtil.montarResumo(rascunhos, avisos, pergunta) : faltas(),
        estado: { rascunhos, etapa: pergunta ? EtapaConversa.AGUARDANDO_RESPOSTA : etapa },
    };
};

/** Resposta ao que não muda nada: repete os rascunhos em andamento ou, sem eles, `ajuda` e as falas. */
const orientar = ({ rascunhos }: Conversa, falas: Falas, ajuda: string | null): Desfecho => {
    if (rascunhos.length > 0) {
        return apresentar(rascunhos, falas);
    }

    const { avisos, pergunta } = falas;
    const partes = [...avisos, pergunta ?? ajuda].filter(Boolean);

    return {
        resposta: partes.length > 0 ? partes.join("\n\n") : ConversaTextoUtil.DISPONIVEL,
        estado: pergunta ? { ...ESTADO_LIVRE, etapa: EtapaConversa.AGUARDANDO_RESPOSTA } : ESTADO_LIVRE,
    };
};

/** Monta os orçamentos do pedido e junta aos que já estavam em montagem. */
const extrair = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
    anteriores: EntradaIaUtil.MensagemAnterior[],
): Promise<Desfecho> => {
    const { empresa_id, etapa } = conversa;

    await db.transaction((transacao) => FuncionalidadeUtil.garantirCota(transacao, empresa_id));

    const imagens = EntradaIaUtil.selecionarImagens(pendentes);
    const ilegiveis = EntradaIaUtil.avisarIlegiveis(pendentes);
    const [padroes] = await db
        .select()
        .from(empresaConfiguracoes)
        .where(eq(empresaConfiguracoes.empresa_id, empresa_id));
    // Fora da resposta a uma pergunta, a conversa anterior é de outro trabalho.
    const historico = etapa === EtapaConversa.AGUARDANDO_RESPOSTA ? EntradaIaUtil.montarHistorico(anteriores) : "";
    const dados = await IaUtil.executar(
        TarefaIa.EXTRACAO_ORCAMENTO,
        {
            texto: `${historico}${EntradaIaUtil.montarMensagens(pendentes)}`,
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id },
    );
    const { rascunhos, avisos } = RascunhoConversaUtil.criar(dados, padroes ?? null);

    if (rascunhos.length === 0) {
        return orientar(conversa, montarFalas(dados, ilegiveis), ConversaTextoUtil.AJUDA);
    }

    const comImagens = await associarImagens(empresa_id, rascunhos, imagens);
    const limitados = RascunhoConversaUtil.limitar([...conversa.rascunhos, ...comImagens], [...ilegiveis, ...avisos]);

    return apresentar(limitados.rascunhos, montarFalas(dados, limitados.avisos));
};

/** Versão atual do orçamento como rascunho; `null` quando ele não existe mais. */
const carregarOrcamento = async (empresaId: string, orcamentoId: string): Promise<RascunhoConversa | null> => {
    const conteudo = await OrcamentoUtil.buscarConteudoAtual(empresaId, orcamentoId);

    if (!conteudo) {
        return null;
    }

    const imagens = await OrcamentoArquivoUtil.herdar(db, {
        orcamento_id: orcamentoId,
        versao: conteudo.versao,
        itens: conteudo.itens,
    });

    return RascunhoConversaUtil.criarDoConteudo(orcamentoId, conteudo, imagens);
};

/** Os últimos gerados na conversa, fora os que já têm rascunho aberto. */
const carregarGerados = async ({ empresa_id, rascunhos, orcamento_ids }: Conversa): Promise<RascunhoConversa[]> => {
    const fechados = orcamento_ids.filter((id) => !rascunhos.some(({ orcamento_id }) => orcamento_id === id));
    const carregados = await Promise.all(fechados.map((id) => carregarOrcamento(empresa_id, id)));

    return carregados.filter((gerado) => gerado !== null);
};

/**
 * Troca os números que a IA devolveu pelas posições dos rascunhos; lista vazia vale por todos. Devolve `[]` quando
 * falta algo em um deles, para nada ser gerado pela metade.
 */
const selecionarConfirmados = ({ rascunhos }: Conversa, numeros: number[]): number[] => {
    const posicoes = numeros.length > 0 ? [...new Set(numeros)].map((numero) => numero - 1) : [...rascunhos.keys()];

    const existentes = posicoes.filter((i) => rascunhos[i]);

    return existentes.every((i) => RascunhoUtil.estaCompleto(rascunhos[i]!.rascunho)) ? existentes : [];
};

const editar = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
    gerados: RascunhoConversa[],
): Promise<Desfecho | Confirmacao> => {
    const { empresa_id, rascunhos: emMontagem } = conversa;

    await FuncionalidadeUtil.garantirGeracao(db, empresa_id);

    const anteriores = await ConversaUtil.listarAnteriores(conversa.id, pendentes);
    const imagens = EntradaIaUtil.selecionarImagens(pendentes);
    const ilegiveis = EntradaIaUtil.avisarIlegiveis(pendentes);
    const saida = await IaUtil.executar(
        TarefaIa.EDICAO_ORCAMENTO,
        {
            texto: EntradaIaUtil.montarEdicao(
                RascunhoConversaUtil.descreverParaIa(emMontagem, gerados),
                anteriores,
                pendentes,
            ),
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id, orcamento_id: (emMontagem[0] ?? gerados[0])?.orcamento_id },
    );

    if (saida.intencao === "novo_orcamento") {
        return extrair(conversa, pendentes, anteriores);
    }

    if (saida.intencao === "confirmar" && ETAPAS_CONFIRMAVEIS.includes(conversa.etapa)) {
        const confirmados = selecionarConfirmados(conversa, saida.confirmados);

        if (confirmados.length > 0) {
            return { gerar: confirmados };
        }
    }

    if (saida.intencao !== "alterar" || saida.operacoes.length === 0) {
        return orientar(conversa, montarFalas(saida, ilegiveis), null);
    }

    const { rascunhos, avisos, alterados } = RascunhoConversaUtil.editar(emMontagem, gerados, saida.operacoes);

    for (const i of alterados) {
        const orcamentoId = rascunhos[i]!.orcamento_id;

        if (orcamentoId) {
            await OrcamentoUtil.garantirEditavel(empresa_id, orcamentoId);
        }
    }

    const falas = montarFalas(saida, [...ilegiveis, ...avisos]);

    if (rascunhos.length === 0) {
        const descartou = emMontagem.length > 0;

        return orientar(
            { ...conversa, rascunhos },
            descartou && !falas.pergunta ? { ...falas, avisos } : falas,
            descartou ? ConversaTextoUtil.RASCUNHO_DESCARTADO : null,
        );
    }

    const comImagens = await associarImagens(
        empresa_id,
        alterados.map((i) => rascunhos[i]!),
        imagens,
    );

    return apresentar(
        rascunhos.map((aberto, i) => comImagens[alterados.indexOf(i)] ?? aberto),
        falas,
    );
};

/** Número de um dos rascunhos quando ele é a mensagem inteira e há mais de um para escolher. */
const identificarEscolhido = ({ etapa, rascunhos }: Conversa, pendentes: MensagemPendente[]): number | null => {
    const [mensagem] = pendentes;
    const numero =
        pendentes.length === 1 && mensagem!.midias.length === 0 ? ComandoUtil.identificarNumero(mensagem!.texto) : null;
    const podeEscolher = etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO && rascunhos.length > 1;

    return podeEscolher && numero !== null && numero <= rascunhos.length ? numero : null;
};

/** Resposta às mensagens, ou o que gerar quando elas confirmam os rascunhos. */
const decidir = async (conversa: Conversa, pendentes: MensagemPendente[]): Promise<Desfecho | Confirmacao> => {
    const comandos = pendentes.map(({ texto, midias }) => {
        return midias.length > 0 ? null : ComandoUtil.identificar(texto);
    });
    const { rascunhos, orcamento_ids, etapa } = conversa;
    const semFalas: Falas = { avisos: [], pergunta: null };
    const ajuda = orcamento_ids.length > 0 ? ConversaTextoUtil.DISPONIVEL : ConversaTextoUtil.AJUDA;
    const escolhido = identificarEscolhido(conversa, pendentes);

    if (comandos.at(-1) === "cancelar") {
        return rascunhos.length > 0
            ? { resposta: ConversaTextoUtil.RASCUNHO_DESCARTADO, estado: ESTADO_LIVRE }
            : orientar(conversa, semFalas, ajuda);
    }

    if (escolhido !== null) {
        return { gerar: [escolhido - 1] };
    }

    const confirmou = comandos.includes("confirmar");
    const respondePergunta = confirmou && etapa === EtapaConversa.AGUARDANDO_RESPOSTA;

    if (comandos.every((comando) => comando !== null) && !respondePergunta) {
        return confirmou && etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO
            ? { gerar: [...rascunhos.keys()] }
            : orientar(conversa, semFalas, ajuda);
    }

    if (!EntradaIaUtil.temConteudo(pendentes)) {
        return { resposta: ConversaTextoUtil.SEM_CONTEUDO };
    }

    const gerados = await carregarGerados(conversa);

    return rascunhos.length > 0 || gerados.length > 0
        ? editar(conversa, pendentes, gerados)
        : extrair(conversa, pendentes, await ConversaUtil.listarAnteriores(conversa.id, pendentes));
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

/** Grava um orçamento, ou uma versão nova dele, a partir do rascunho. */
const salvar = async (
    transacao: Transacao,
    empresaId: string,
    { orcamento_id, rascunho }: RascunhoConversa,
    imagens: (string | null)[],
) => {
    const dados = RascunhoUtil.converterParaOrcamento(rascunho);

    return orcamento_id
        ? {
              orcamento_id,
              orcamento_versao_id: await OrcamentoUtil.editar(transacao, empresaId, orcamento_id, dados, imagens),
          }
        : OrcamentoUtil.criar(transacao, empresaId, dados, imagens);
};

/** Gera os rascunhos escolhidos, todos ou nenhum, e deixa os PDFs para enviar; os outros seguem em montagem. */
const gerar = async (conversa: Conversa, pendentes: MensagemPendente[], posicoes: number[]) => {
    const { empresa_id, rascunhos, orcamento_ids } = conversa;
    const escolhidos = posicoes.map((i) => rascunhos[i]!);
    const restantes = rascunhos.filter((_, i) => !posicoes.includes(i));
    const novos = escolhidos.filter(({ orcamento_id }) => orcamento_id === null).length;
    const imagens = await Promise.all(escolhidos.map(({ rascunho }) => fixarImagens(empresa_id, rascunho)));
    const chave = pendentes.at(-1)!.id;

    await db.transaction(async (transacao) => {
        const gerados: string[] = [];

        await FuncionalidadeUtil.garantirCotaPara(transacao, empresa_id, novos);

        for (const [i, escolhido] of escolhidos.entries()) {
            const gerado = await salvar(transacao, empresa_id, escolhido, imagens[i]!);

            gerados.push(gerado.orcamento_id);
            await IaUsoUtil.vincularOrcamento(transacao, empresa_id, gerado.orcamento_id);
            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio: `${chave}-documento-${i + 1}`,
                orcamento_versao_id: gerado.orcamento_versao_id,
            });
        }

        if (restantes.length > 0) {
            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio: `${chave}-restantes`,
                texto: ConversaTextoUtil.montarRestantes(restantes),
            });
        }

        // Mudar um dos últimos gerados não tira os outros do alcance da conversa.
        const mesmoGrupo = gerados.some((id) => orcamento_ids.includes(id));

        await transacao
            .update(conversas)
            .set({
                etapa: restantes.length > 0 ? definirEtapa(restantes) : EtapaConversa.LIVRE,
                rascunhos: restantes,
                orcamento_ids: [...new Set([...gerados, ...(mesmoGrupo ? orcamento_ids : [])])].slice(
                    0,
                    RascunhoConversaUtil.MAXIMO_RASCUNHOS,
                ),
            })
            .where(and(eq(conversas.id, conversa.id), eq(conversas.empresa_id, empresa_id)));
        await marcarRespondidas(transacao, pendentes);
    });
};

/** Diz se vale avisar que o orçamento está sendo montado: só num trabalho novo e com o que ler. */
export const mereceAviso = (conversa: Conversa, pendentes: MensagemPendente[]): boolean => {
    const tamanho = pendentes.reduce((soma, { texto }) => soma + texto.length, 0);
    const temMidia = pendentes.some(({ midias }) => midias.some(({ status }) => status === StatusMidia.PRONTA));

    return conversa.rascunhos.length === 0 && (temMidia || tamanho >= MINIMO_TEXTO_AVISO);
};

/**
 * Responde às mensagens e atualiza a conversa numa transação só. O erro que a pessoa pode resolver vira resposta;
 * qualquer outro é lançado, com as mensagens ainda pendentes.
 */
export const responder = async (conversa: Conversa, pendentes: MensagemPendente[]) => {
    let desfecho: Desfecho;

    try {
        const decisao = await decidir(conversa, pendentes);

        if ("gerar" in decisao) {
            return await gerar(conversa, pendentes, decisao.gerar);
        }

        desfecho = decisao;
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
