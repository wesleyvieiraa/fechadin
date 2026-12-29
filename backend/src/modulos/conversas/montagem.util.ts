import {
    type AlteracaoModelo,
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
import type { RespostaModelo, SaidaIa } from "../../integracoes/ia/ia.tarefas";
import * as IaUtil from "../../integracoes/ia/ia.util";
import { ErroApi } from "../../utils/erros";
import * as OfertaCatalogoUtil from "../catalogo/oferta-catalogo.util";
import * as PrecoRascunhoUtil from "../catalogo/preco-rascunho.util";
import * as LogoUtil from "../empresas/logo.util";
import * as OrcamentoArquivoUtil from "../orcamentos/orcamento-arquivo.util";
import * as OrcamentoUtil from "../orcamentos/orcamento.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as TemplateUtil from "../templates/template.util";
import * as CatalogoConversaUtil from "./catalogo-conversa.util";
import * as CatalogoTextoUtil from "./catalogo-texto.util";
import * as ComandoUtil from "./comando.util";
import * as ConfiguracaoConversaUtil from "./configuracao-conversa.util";
import * as ConfiguracaoTextoUtil from "./configuracao-texto.util";
import * as ContaPagamentoUtil from "../recebimentos/conta-pagamento.util";
import * as CostumePagamentoUtil from "../recebimentos/costume-pagamento.util";
import * as ConversaTextoUtil from "./conversa-texto.util";
import * as ConversaUtil from "./conversa.util";
import type { MensagemPendente } from "./conversa.util";
import * as EntradaIaUtil from "./entrada-ia.util";
import * as MensagemUtil from "./mensagem.util";
import * as ModeloConversaUtil from "./modelo-conversa.util";
import * as ModeloPendenciaUtil from "./modelo-pendencia.util";
import * as ModeloTextoUtil from "./modelo-texto.util";
import * as RascunhoConversaUtil from "./rascunho-conversa.util";
import * as RascunhoUtil from "./rascunho.util";

/** Texto curto e sem arquivo costuma ser cumprimento: não vale avisar que o orçamento está sendo montado. */
const MINIMO_TEXTO_AVISO = 40;

/** Acima disto, a mensagem que cita um logo é tratada como pedido de orçamento. */
const MAXIMO_TEXTO_LOGO = 100;

const FALA_DE_LOGO = /\blogo(?:tipo|marca)?\b/i;

const FALA_DE_ORCAMENTO = /or[cç]amento/i;

/** Nelas a mensagem costuma responder à última do sistema. */
const ETAPAS_COM_HISTORICO: EtapaConversa[] = [EtapaConversa.AGUARDANDO_RESPOSTA, EtapaConversa.AGUARDANDO_MODELO];

const ETAPAS_CONFIRMAVEIS: EtapaConversa[] = [EtapaConversa.AGUARDANDO_CONFIRMACAO, EtapaConversa.AGUARDANDO_RESPOSTA];

type Conversa = typeof conversas.$inferSelect;

type RespostaEdicao = SaidaIa<typeof TarefaIa.EDICAO_ORCAMENTO>;

/** A pendência, do modelo ou do catálogo, que não vem aqui é apagada. */
type Estado = Pick<Conversa, "etapa" | "rascunhos"> &
    Partial<Pick<Conversa, "pendencia_modelo" | "pendencia_catalogo">>;

/** O que é respondido e, quando muda, como a conversa fica. */
type Desfecho = { resposta: string; estado?: Estado };

/** Resposta sobre os orçamentos, com as falas à parte para o caso de a do modelo entrar no lugar. */
type DesfechoOrcamento = Required<Desfecho> & { falas: string[] };

/** Posições, em `rascunhos`, do que a pessoa mandou gerar; sem `rascunhos`, valem os da conversa. */
type Confirmacao = { gerar: number[]; rascunhos?: RascunhoConversa[] };

/** O que vai na resposta além do resumo. */
type Falas = { avisos: string[]; pergunta: string | null };

const ESTADO_LIVRE: Estado = { etapa: EtapaConversa.LIVRE, rascunhos: [] };

/**
 * O recado da IA abre a resposta, antes dos avisos do código. Recado que termina em pergunta vale como a pergunta,
 * para a resposta da pessoa ser lida como resposta a ela.
 */
const montarFalas = (saida: { recado: string | null; pergunta: string | null }, avisos: string[]): Falas => {
    const recado = ConversaTextoUtil.prepararFala(saida.recado);
    const pergunta = ConversaTextoUtil.prepararFala(saida.pergunta);

    if (!pergunta && recado?.endsWith("?")) {
        return { avisos, pergunta: recado };
    }

    return { avisos: recado ? [recado, ...avisos] : avisos, pergunta };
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
const apresentar = (rascunhos: RascunhoConversa[], { avisos, pergunta }: Falas): DesfechoOrcamento => {
    const etapa = definirEtapa(rascunhos);
    const completos = etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO;
    const faltas = () => {
        return [ConversaTextoUtil.montarPergunta(rascunhos, avisos), pergunta].filter(Boolean).join("\n\n");
    };

    return {
        resposta: completos ? ConversaTextoUtil.montarResumo(rascunhos, avisos, pergunta) : faltas(),
        estado: { rascunhos, etapa: pergunta ? EtapaConversa.AGUARDANDO_RESPOSTA : etapa },
        falas: avisos,
    };
};

/** Resposta ao que não muda nada: repete os rascunhos em andamento ou, sem eles, `ajuda` e as falas. */
const orientar = (
    { rascunhos }: Pick<Conversa, "rascunhos">,
    falas: Falas,
    ajuda: string | null,
): DesfechoOrcamento => {
    if (rascunhos.length > 0) {
        return apresentar(rascunhos, falas);
    }

    const { avisos, pergunta } = falas;
    const partes = [...avisos, pergunta ?? ajuda].filter(Boolean);

    return {
        resposta: partes.length > 0 ? partes.join("\n\n") : ConversaTextoUtil.DISPONIVEL,
        estado: pergunta ? { ...ESTADO_LIVRE, etapa: EtapaConversa.AGUARDANDO_RESPOSTA } : ESTADO_LIVRE,
        falas: avisos,
    };
};

/** Resposta ao que não mudou nenhum orçamento: com algo a dizer, não repete o resumo que a pessoa já recebeu. */
const responderSemMudanca = (conversa: Conversa, falas: Falas): DesfechoOrcamento => {
    const desfecho = orientar(conversa, falas, null);
    const partes = [...falas.avisos, falas.pergunta].filter(Boolean);
    const completos = definirEtapa(conversa.rascunhos) === EtapaConversa.AGUARDANDO_CONFIRMACAO;

    if (conversa.rascunhos.length === 0 || !completos || partes.length === 0) {
        return desfecho;
    }

    const final = falas.pergunta ? [] : [ConversaTextoUtil.PEDIR_CONFIRMACAO];

    return { ...desfecho, resposta: [...partes, ...final].join("\n\n") };
};

const obterProposta = ({ pendencia_modelo }: Conversa): AlteracaoModelo | null => {
    return pendencia_modelo?.tipo === "aplicar" ? pendencia_modelo.alteracao : null;
};

/** `null` também quando o arquivo do logo não pôde ser lido. */
const buscarCorLogo = async (logoChave: string | null): Promise<string | null> => {
    return (
        logoChave &&
        ArmazenamentoUtil.ler(logoChave)
            .then(LogoUtil.extrairCor)
            .catch(() => null)
    );
};

const buscarOfertaRefazer = async ({ empresa_id, pendencia_modelo }: Conversa): Promise<number | null> => {
    if (pendencia_modelo?.tipo !== "refazer") {
        return null;
    }

    const conteudo = await OrcamentoUtil.buscarConteudoAtual(empresa_id, pendencia_modelo.orcamento_id);

    return conteudo?.numero ?? null;
};

const descreverModelo = async (conversa: Conversa): Promise<string> => {
    const vigente = await TemplateUtil.buscarVigente(conversa.empresa_id);
    const { cor_principal_anterior } = vigente;
    const [corLogo, ofertaRefazer] = await Promise.all([
        buscarCorLogo(vigente.logo_chave),
        buscarOfertaRefazer(conversa),
    ]);
    const { layout, cor_principal, cor_secundaria, fonte, campos_visiveis, formato_envio, logo_chave } = vigente;
    const atual = { layout, cor_principal, cor_secundaria, fonte, campos_visiveis, formato_envio };

    return EntradaIaUtil.montarModelo(
        { ...atual, tem_logo: logo_chave !== null, cor_logo: corLogo, cor_anterior: cor_principal_anterior },
        obterProposta(conversa),
        ofertaRefazer,
    );
};

/** Abre a resposta com `fala` e segue com os orçamentos em montagem, quando há algum. */
const voltarAosOrcamentos = (rascunhos: RascunhoConversa[], fala: string): Desfecho => {
    return orientar({ rascunhos }, { avisos: [fala], pergunta: null }, null);
};

/** Mostra as mudanças e espera a confirmação; os rascunhos continuam guardados. */
const proporModelo = async (
    empresaId: string,
    alteracao: AlteracaoModelo,
    falas: string[],
    rascunhos: RascunhoConversa[],
): Promise<Desfecho> => {
    const { campos_visiveis } = await TemplateUtil.buscarVigente(empresaId);
    const mudancas = ModeloConversaUtil.listarMudancas(alteracao, campos_visiveis);

    if (mudancas.length === 0) {
        return voltarAosOrcamentos(rascunhos, [...falas, ModeloTextoUtil.JA_ASSIM].join("\n\n"));
    }

    return {
        resposta: ModeloTextoUtil.montarProposta(falas, mudancas, rascunhos.length > 0),
        estado: {
            rascunhos,
            etapa: EtapaConversa.AGUARDANDO_MODELO,
            pendencia_modelo: { tipo: "aplicar", alteracao },
        },
    };
};

/** Último orçamento gerado, se ainda puder ganhar outra versão. */
const buscarRefazivel = async ({ empresa_id, orcamento_ids }: Conversa) => {
    const [orcamentoId] = orcamento_ids;

    if (!orcamentoId) {
        return null;
    }

    try {
        await FuncionalidadeUtil.garantirGeracao(db, empresa_id);
        await OrcamentoUtil.garantirEditavel(empresa_id, orcamentoId);
    } catch (erro) {
        if (erro instanceof ErroApi) {
            return null;
        }

        throw erro;
    }

    const conteudo = await OrcamentoUtil.buscarConteudoAtual(empresa_id, orcamentoId);

    return conteudo && { orcamento_id: orcamentoId, numero: conteudo.numero };
};

/**
 * Salva a proposta e volta aos orçamentos em montagem ou, sem eles, oferece refazer o último gerado. A que não pode
 * ser salva é descartada com o motivo, para o próximo "sim" não repetir o erro.
 */
const aplicarModelo = async (
    conversa: Conversa,
    alteracao: AlteracaoModelo,
    rascunhos: RascunhoConversa[],
): Promise<Desfecho> => {
    try {
        await ModeloPendenciaUtil.aplicar(conversa.empresa_id, alteracao);
    } catch (erro) {
        if (erro instanceof ErroApi) {
            return voltarAosOrcamentos(rascunhos, erro.mensagens.join(" "));
        }

        throw erro;
    }

    const refazivel = rascunhos.length === 0 ? await buscarRefazivel(conversa) : null;

    if (!refazivel) {
        return voltarAosOrcamentos(rascunhos, ModeloTextoUtil.SALVO);
    }

    return {
        resposta: `${ModeloTextoUtil.SALVO}\n\n${ModeloTextoUtil.montarOfertaRefazer(refazivel.numero)}`,
        estado: {
            rascunhos,
            etapa: EtapaConversa.AGUARDANDO_MODELO,
            pendencia_modelo: { tipo: "refazer", orcamento_id: refazivel.orcamento_id },
        },
    };
};

/** Junta à resposta sobre os orçamentos o que a pessoa disse do modelo. `mexeu` diz se algum orçamento mudou. */
const incluirModelo = async (
    conversa: Conversa,
    { resposta, estado, falas }: DesfechoOrcamento,
    { proposta: decisao, mudancas }: RespostaModelo,
    imagens: EntradaIaUtil.Midia[],
    mexeu: boolean,
): Promise<Desfecho> => {
    const { empresa_id } = conversa;
    const { rascunhos } = estado;
    const proposta = obterProposta(conversa);

    if (mudancas.length > 0) {
        const { personalizavel, campos_visiveis } = await TemplateUtil.buscarVigente(empresa_id);
        const logos = imagens.map(({ chave, chave_transparente }) => (chave_transparente ?? chave)!);
        const { alteracao, avisos, falta_logo } = ModeloConversaUtil.converter(
            mudancas,
            logos,
            { personalizavel, campos_visiveis },
            decisao === "recusa" ? null : proposta,
        );
        const pedirLogo = falta_logo ? ModeloTextoUtil.PEDIR_LOGO : null;

        if (alteracao && !(await ModeloPendenciaUtil.podeAlterar(empresa_id))) {
            return orientar({ rascunhos }, { avisos: [...falas, ModeloTextoUtil.LIMITE_DIARIO], pergunta: null }, null);
        }

        // Sem nada novo que dê para aplicar, a proposta anterior continua valendo.
        const aberta = alteracao ?? proposta;

        return aberta
            ? proporModelo(empresa_id, aberta, [...falas, ...avisos, ...(pedirLogo ? [pedirLogo] : [])], rascunhos)
            : orientar({ rascunhos }, { avisos: [...falas, ...avisos], pergunta: pedirLogo }, null);
    }

    if (!proposta) {
        return { resposta, estado };
    }

    if (decisao === "confirma") {
        return aplicarModelo(conversa, proposta, rascunhos);
    }

    if (decisao === "recusa" || mexeu) {
        return { resposta: `${ModeloTextoUtil.MANTIDO}\n\n${resposta}`, estado };
    }

    return proporModelo(empresa_id, proposta, falas, rascunhos);
};

/** Monta os orçamentos do pedido e junta aos que já estavam em montagem. */
const extrair = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
    anteriores: EntradaIaUtil.MensagemAnterior[],
    nota: string,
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
    const historico = ETAPAS_COM_HISTORICO.includes(etapa) ? EntradaIaUtil.montarHistorico(anteriores) : "";
    const dados = await IaUtil.executar(
        TarefaIa.EXTRACAO_ORCAMENTO,
        {
            texto: `${await descreverModelo(conversa)}${historico}${EntradaIaUtil.montarMensagens(pendentes)}${nota}`,
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id },
    );
    const recebePeloLink = await ContaPagamentoUtil.podeCobrar(db, empresa_id);
    const { rascunhos, avisos } = RascunhoConversaUtil.criar(dados, {
        ...padroes,
        costume: await CostumePagamentoUtil.buscar(empresa_id, recebePeloLink),
        recebe_pelo_link: recebePeloLink,
    });

    if (rascunhos.length === 0) {
        const orientacao = orientar(conversa, montarFalas(dados, ilegiveis), ConversaTextoUtil.AJUDA);

        return incluirModelo(conversa, orientacao, dados.modelo, imagens, false);
    }

    const comPrecos = await PrecoRascunhoUtil.preencherPrecos(empresa_id, rascunhos);
    const comImagens = await associarImagens(empresa_id, comPrecos.rascunhos, imagens);
    const limitados = RascunhoConversaUtil.limitar(
        [...conversa.rascunhos, ...comImagens],
        [...ilegiveis, ...avisos, ...comPrecos.avisos],
    );

    const apresentacao = apresentar(limitados.rascunhos, montarFalas(dados, limitados.avisos));

    return incluirModelo(conversa, apresentacao, dados.modelo, imagens, true);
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

/** Resposta à oferta de refazer dada em texto livre; a que não decide nada deixa a oferta de pé. */
const responderOferta = async (
    conversa: Conversa,
    saida: RespostaEdicao,
    falas: Falas,
): Promise<Desfecho | Confirmacao | null> => {
    const { empresa_id, pendencia_modelo: pendencia } = conversa;

    if (pendencia?.tipo !== "refazer" || saida.modelo.mudancas.length > 0 || saida.operacoes.length > 0) {
        return null;
    }

    if (saida.intencao === "confirmar" || saida.modelo.proposta === "confirma") {
        const anterior = await carregarOrcamento(empresa_id, pendencia.orcamento_id);

        return anterior && { gerar: [0], rascunhos: [anterior] };
    }

    if (saida.modelo.proposta === "recusa") {
        return null;
    }

    const desfecho = responderSemMudanca(conversa, falas);
    const etapa = falas.pergunta ? EtapaConversa.AGUARDANDO_RESPOSTA : EtapaConversa.AGUARDANDO_MODELO;

    return { ...desfecho, estado: { ...desfecho.estado, etapa, pendencia_modelo: pendencia } };
};

const editar = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
    gerados: RascunhoConversa[],
    nota: string,
): Promise<Desfecho | Confirmacao> => {
    const { empresa_id, rascunhos: emMontagem } = conversa;

    await FuncionalidadeUtil.garantirGeracao(db, empresa_id);

    const anteriores = await ConversaUtil.listarAnteriores(conversa.id, pendentes);
    const imagens = EntradaIaUtil.selecionarImagens(pendentes);
    const ilegiveis = EntradaIaUtil.avisarIlegiveis(pendentes);
    const saida = await IaUtil.executar(
        TarefaIa.EDICAO_ORCAMENTO,
        {
            texto: [
                await descreverModelo(conversa),
                EntradaIaUtil.montarEdicao(
                    RascunhoConversaUtil.descreverParaIa(emMontagem, gerados),
                    anteriores,
                    pendentes,
                ),
                nota,
            ].join(""),
            imagens: await EntradaIaUtil.carregarImagens(imagens),
        },
        { empresa_id, orcamento_id: (emMontagem[0] ?? gerados[0])?.orcamento_id },
    );

    if (saida.intencao === "novo_orcamento") {
        return extrair(conversa, pendentes, anteriores, nota);
    }

    // Com uma mudança no modelo, ela é confirmada antes de gerar.
    const semModelo = saida.modelo.mudancas.length === 0;

    if (saida.intencao === "confirmar" && semModelo && ETAPAS_CONFIRMAVEIS.includes(conversa.etapa)) {
        const confirmados = selecionarConfirmados(conversa, saida.confirmados);

        if (confirmados.length > 0) {
            return { gerar: confirmados };
        }
    }

    const respostaOferta = await responderOferta(conversa, saida, montarFalas(saida, ilegiveis));

    if (respostaOferta) {
        return respostaOferta;
    }

    if (saida.intencao !== "alterar" || saida.operacoes.length === 0) {
        const orientacao = responderSemMudanca(conversa, montarFalas(saida, ilegiveis));

        return incluirModelo(conversa, orientacao, saida.modelo, imagens, false);
    }

    const { rascunhos, avisos, alterados } = RascunhoConversaUtil.editar(
        emMontagem,
        gerados,
        saida.operacoes,
        await ContaPagamentoUtil.podeCobrar(db, empresa_id),
    );

    for (const i of alterados) {
        const orcamentoId = rascunhos[i]!.orcamento_id;

        if (orcamentoId) {
            await OrcamentoUtil.garantirEditavel(empresa_id, orcamentoId);
        }
    }

    const comPrecos = await PrecoRascunhoUtil.preencherPrecos(
        empresa_id,
        alterados.map((i) => rascunhos[i]!),
    );
    const falas = montarFalas(saida, [...ilegiveis, ...avisos, ...comPrecos.avisos]);

    if (rascunhos.length === 0) {
        const descartou = emMontagem.length > 0;
        const orientacao = orientar(
            { rascunhos },
            descartou && !falas.pergunta ? { ...falas, avisos } : falas,
            descartou ? ConversaTextoUtil.RASCUNHO_DESCARTADO : null,
        );

        return incluirModelo(conversa, orientacao, saida.modelo, imagens, descartou);
    }

    const comImagens = await associarImagens(empresa_id, comPrecos.rascunhos, imagens);

    const apresentacao = apresentar(
        rascunhos.map((aberto, i) => comImagens[alterados.indexOf(i)] ?? aberto),
        falas,
    );

    return incluirModelo(conversa, apresentacao, saida.modelo, imagens, true);
};

/** Responde ao "sim", "não" ou "pronto" com uma pendência do modelo; `null` quando a mensagem precisa ser lida. */
const responderPendencia = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
): Promise<Desfecho | Confirmacao | null> => {
    const { empresa_id, etapa, pendencia_modelo: pendencia, rascunhos } = conversa;
    const ultima = pendentes.at(-1)!;
    const soComandos = pendentes.every(({ texto, midias }) => {
        return midias.length === 0 && (ComandoUtil.identificar(texto) !== null || ComandoUtil.ehRecusa(texto));
    });

    if (etapa !== EtapaConversa.AGUARDANDO_MODELO || !pendencia || !soComandos) {
        return null;
    }

    if (ComandoUtil.ehRecusa(ultima.texto)) {
        return pendencia.tipo === "aplicar"
            ? voltarAosOrcamentos(rascunhos, ModeloTextoUtil.MANTIDO)
            : { resposta: ConversaTextoUtil.DISPONIVEL, estado: ESTADO_LIVRE };
    }

    const confirmou = pendentes.some(({ texto }) => ComandoUtil.identificar(texto) === "confirmar");

    if (pendencia.tipo === "aplicar") {
        return confirmou
            ? aplicarModelo(conversa, pendencia.alteracao, rascunhos)
            : proporModelo(empresa_id, pendencia.alteracao, [], rascunhos);
    }

    const anterior = confirmou ? await carregarOrcamento(empresa_id, pendencia.orcamento_id) : null;

    return anterior
        ? { gerar: [0], rascunhos: [anterior] }
        : { resposta: ConversaTextoUtil.DISPONIVEL, estado: ESTADO_LIVRE };
};

/** Número do único rascunho a gerar, quando a mensagem só diz isso e há mais de um em montagem. */
const identificarEscolhido = ({ etapa, rascunhos }: Conversa, pendentes: MensagemPendente[]): number | null => {
    const [mensagem] = pendentes;
    const numero =
        pendentes.length === 1 && mensagem!.midias.length === 0
            ? ComandoUtil.identificarEscolha(mensagem!.texto)
            : null;
    const podeEscolher = etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO && rascunhos.length > 1;

    return podeEscolher && numero !== null && numero <= rascunhos.length ? numero : null;
};

/** Resposta às mensagens, ou o que gerar quando elas confirmam os rascunhos. `nota` vai para a IA depois delas. */
const decidir = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
    nota: string,
): Promise<Desfecho | Confirmacao> => {
    const comandos = pendentes.map(({ texto, midias }) => {
        return midias.length > 0 ? null : ComandoUtil.identificar(texto);
    });
    const { rascunhos, orcamento_ids, etapa } = conversa;
    const respostaPendencia = await responderPendencia(conversa, pendentes);

    if (respostaPendencia) {
        return respostaPendencia;
    }

    const semFalas: Falas = { avisos: [], pergunta: null };
    const pedeOrcamento = pendentes.some(({ texto }) => FALA_DE_ORCAMENTO.test(texto));
    const ajuda = orcamento_ids.length > 0 && !pedeOrcamento ? ConversaTextoUtil.DISPONIVEL : ConversaTextoUtil.AJUDA;
    const escolhido = identificarEscolhido(conversa, pendentes);

    if (comandos.at(-1) === "cancelar") {
        return rascunhos.length > 0
            ? { resposta: ConversaTextoUtil.RASCUNHO_DESCARTADO, estado: ESTADO_LIVRE }
            : orientar(conversa, semFalas, ajuda);
    }

    if (escolhido !== null) {
        return { gerar: [escolhido - 1] };
    }

    const soRecusou = pendentes.every(({ texto, midias }) => midias.length === 0 && ComandoUtil.ehRecusa(texto));

    if (soRecusou && etapa === EtapaConversa.AGUARDANDO_CONFIRMACAO) {
        return { resposta: ConversaTextoUtil.O_QUE_MUDAR };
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
        ? editar(conversa, pendentes, gerados, nota)
        : extrair(conversa, pendentes, await ConversaUtil.listarAnteriores(conversa.id, pendentes), nota);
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
const gerar = async (conversa: Conversa, pendentes: MensagemPendente[], posicoes: number[], prefixo: string | null) => {
    const { empresa_id, rascunhos, orcamento_ids } = conversa;
    const escolhidos = posicoes.map((i) => rascunhos[i]!);
    const restantes = rascunhos.filter((_, i) => !posicoes.includes(i));
    const itensNovos = escolhidos.flatMap(({ orcamento_id, rascunho }) => (orcamento_id ? [] : rascunho.itens));
    const novos = escolhidos.filter(({ orcamento_id }) => orcamento_id === null).length;
    const imagens = await Promise.all(escolhidos.map(({ rascunho }) => fixarImagens(empresa_id, rascunho)));
    const chave = pendentes.at(-1)!.id;
    const lembrete =
        novos > 0 && restantes.length === 0 ? await ConfiguracaoConversaUtil.montarLembrete(conversa) : null;

    await db.transaction(async (transacao) => {
        const gerados: string[] = [];

        await FuncionalidadeUtil.garantirCotaPara(transacao, empresa_id, novos);

        if (prefixo) {
            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio: `${chave}-prefixo`,
                texto: prefixo,
            });
        }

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

        await OfertaCatalogoUtil.aprenderApelidos(
            transacao,
            empresa_id,
            escolhidos.flatMap(({ rascunho }) => rascunho.itens),
        );

        if (restantes.length > 0) {
            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio: `${chave}-restantes`,
                texto: ConversaTextoUtil.montarRestantes(restantes),
            });
        }

        if (lembrete) {
            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio: `${chave}-configuracao`,
                texto: ConfiguracaoTextoUtil.montarLembretePdf(lembrete.texto),
            });
        }

        // Uma pergunta por vez: a oferta espera o próximo orçamento quando já vai outra.
        const oferta =
            restantes.length === 0 && !lembrete
                ? await OfertaCatalogoUtil.montar(transacao, empresa_id, itensNovos)
                : [];
        const pendenciaCatalogo =
            oferta.length > 0
                ? {
                      itens: oferta.slice(0, OfertaCatalogoUtil.MAXIMO_OFERTA),
                      chave_envio: `${chave}${MensagemUtil.SUFIXO_OFERTA_CATALOGO}`,
                  }
                : null;

        if (pendenciaCatalogo) {
            const { itens, chave_envio } = pendenciaCatalogo;

            await MensagemUtil.gravarSaida(transacao, {
                conversa_id: conversa.id,
                chave_envio,
                texto: CatalogoTextoUtil.montarOferta(itens, oferta.length - itens.length),
            });
        }

        const etapaFinal = pendenciaCatalogo ? EtapaConversa.AGUARDANDO_CATALOGO : EtapaConversa.LIVRE;

        // Mudar um dos últimos gerados não tira os outros do alcance da conversa.
        const mesmoGrupo = gerados.some((id) => orcamento_ids.includes(id));

        await transacao
            .update(conversas)
            .set({
                etapa: restantes.length > 0 ? definirEtapa(restantes) : etapaFinal,
                rascunhos: restantes,
                pendencia_modelo: null,
                pendencia_catalogo: pendenciaCatalogo,
                configuracao: lembrete?.configuracao ?? conversa.configuracao,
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

    const respondeSistema = ETAPAS_COM_HISTORICO.includes(conversa.etapa);
    const falaDoLogo = tamanho < MAXIMO_TEXTO_LOGO && pendentes.some(({ texto }) => FALA_DE_LOGO.test(texto));
    const ehTrabalhoNovo = conversa.rascunhos.length === 0 && !respondeSistema && !falaDoLogo;

    return ehTrabalhoNovo && (temMidia || tamanho >= MINIMO_TEXTO_AVISO);
};

/** Estado final: a oferta que a pessoa ainda não viu sobrevive ao que não abre outro assunto. */
const definirEstado = (
    { pendencia_catalogo }: Conversa,
    catalogo: CatalogoConversaUtil.DesfechoCatalogo | null,
    estado: Estado | undefined,
): Estado | undefined => {
    if (catalogo?.tipo !== "segue") {
        return estado;
    }

    if (!catalogo.manter_oferta) {
        return estado ?? ESTADO_LIVRE;
    }

    return estado?.etapa === EtapaConversa.LIVRE
        ? { ...estado, etapa: EtapaConversa.AGUARDANDO_CATALOGO, pendencia_catalogo }
        : estado;
};

const gravarResposta = async (conversa: Conversa, pendentes: MensagemPendente[], { resposta, estado }: Desfecho) => {
    // Depois do primeiro orçamento, o lembrete só vai junto com um PDF novo.
    const lembrete =
        estado?.etapa === EtapaConversa.LIVRE && conversa.orcamento_ids.length === 0
            ? await ConfiguracaoConversaUtil.montarLembrete(conversa)
            : null;

    await db.transaction(async (transacao) => {
        if (estado) {
            await transacao
                .update(conversas)
                .set({
                    pendencia_modelo: null,
                    pendencia_catalogo: null,
                    ...estado,
                    ...(lembrete && { configuracao: lembrete.configuracao }),
                })
                .where(eq(conversas.id, conversa.id));
        }

        await MensagemUtil.gravarSaida(transacao, {
            conversa_id: conversa.id,
            chave_envio: `${pendentes.at(-1)!.id}-resposta`,
            texto: [resposta, lembrete?.texto].filter(Boolean).join("\n\n"),
        });
        await marcarRespondidas(transacao, pendentes);
    });
};

/**
 * Responde às mensagens e atualiza a conversa numa transação só. O erro que a pessoa pode resolver vira resposta;
 * qualquer outro é lançado, com as mensagens ainda pendentes.
 */
export const responder = async (conversa: Conversa, pendentes: MensagemPendente[]) => {
    const catalogo = await CatalogoConversaUtil.responder(conversa, pendentes);

    if (catalogo?.tipo === "respondida") {
        const { resposta, pendencia } = catalogo;
        const estado = pendencia
            ? { rascunhos: [], etapa: EtapaConversa.AGUARDANDO_CATALOGO, pendencia_catalogo: pendencia }
            : ESTADO_LIVRE;

        return gravarResposta(conversa, pendentes, { resposta, estado });
    }

    const atual = catalogo ? { ...conversa, etapa: EtapaConversa.LIVRE } : conversa;
    const prefixo = catalogo?.prefixo ?? null;
    let desfecho: Desfecho;

    try {
        const decisao = await decidir(atual, pendentes, catalogo?.nota ?? "");

        if ("gerar" in decisao) {
            const rascunhos = decisao.rascunhos ?? conversa.rascunhos;

            return await gerar({ ...atual, rascunhos }, pendentes, decisao.gerar, prefixo);
        }

        desfecho = decisao;
    } catch (erro) {
        if (!(erro instanceof ErroApi)) {
            throw erro;
        }

        desfecho = { resposta: erro.mensagens.join(" ") };
    }

    await gravarResposta(conversa, pendentes, {
        resposta: [prefixo, desfecho.resposta].filter(Boolean).join("\n\n"),
        estado: definirEstado(conversa, catalogo, desfecho.estado),
    });
};
