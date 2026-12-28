import {
    ChaveFuncionalidade,
    esquemaItemCatalogo,
    EtapaConversa,
    type ItemOfertaCatalogo,
    type PendenciaCatalogo,
    TarefaIa,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { type conversas, mensagens } from "../../db/schema";
import type { SaidaIa } from "../../integracoes/ia/ia.tarefas";
import * as IaUtil from "../../integracoes/ia/ia.util";
import * as CatalogoJobs from "../catalogo/catalogo.jobs";
import * as OfertaCatalogoUtil from "../catalogo/oferta-catalogo.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as CatalogoTextoUtil from "./catalogo-texto.util";
import * as ComandoUtil from "./comando.util";
import * as ConversaTextoUtil from "./conversa-texto.util";
import * as ConversaUtil from "./conversa.util";
import type { MensagemPendente } from "./conversa.util";
import * as EntradaIaUtil from "./entrada-ia.util";
import * as RascunhoUtil from "./rascunho.util";

type Conversa = typeof conversas.$inferSelect;

type RespostaIa = SaidaIa<typeof TarefaIa.RESPOSTA_CATALOGO>;

/**
 * `respondida`: a resposta está pronta; `pendencia` é a oferta que continua aberta.
 * `segue`: ainda há o que atender nas mensagens. `prefixo` abre a resposta e `nota` vai para a IA. Com
 * `manter_oferta`, a pergunta ainda não chegou à pessoa.
 */
export type DesfechoCatalogo =
    | { tipo: "respondida"; resposta: string; pendencia: PendenciaCatalogo | null }
    | { tipo: "segue"; prefixo: string | null; nota: string; manter_oferta: boolean };

/** `false` quando a pergunta saiu depois das mensagens: elas não são resposta a ela. */
const foiVista = async (conversaId: string, chaveEnvio: string, pendentes: MensagemPendente[]): Promise<boolean> => {
    const [pergunta] = await db
        .select({ enviada_em: mensagens.processada_em })
        .from(mensagens)
        .where(and(eq(mensagens.conversa_id, conversaId), eq(mensagens.chave_envio, chaveEnvio)));
    const enviadaEm = pergunta?.enviada_em;

    return Boolean(enviadaEm) && pendentes.some(({ criado_em }) => criado_em > enviadaEm!);
};

/** Itens aceitos, com o preço corrigido; `null` quando algum não existe na oferta ou o preço não é válido. */
const selecionar = (oferta: ItemOfertaCatalogo[], escolhas: RespostaIa["itens"]): ItemOfertaCatalogo[] | null => {
    const porNumero = new Map(escolhas.map((escolha) => [escolha.item, escolha]));
    const selecionados = [...porNumero.values()].map(({ item: numero, preco_reais }) => {
        const item = oferta[numero - 1];
        const preco = preco_reais === null ? item?.preco_centavos : RascunhoUtil.converterReais(preco_reais);
        const valido = esquemaItemCatalogo.shape.preco_centavos.safeParse(preco);

        return item && valido.success ? { ...item, preco_centavos: valido.data } : null;
    });

    return selecionados.length > 0 && selecionados.every((item) => item !== null) ? selecionados : null;
};

const guardar = async (empresaId: string, itens: ItemOfertaCatalogo[]) => {
    const resultado = await db.transaction((transacao) => OfertaCatalogoUtil.gravar(transacao, empresaId, itens));

    if (resultado.mudou) {
        await CatalogoJobs.avisarMudanca(empresaId);
    }

    return resultado;
};

const juntar = (...partes: (string | null | false)[]) => partes.filter(Boolean).join("\n\n");

const responderGuardando = async (
    empresaId: string,
    oferta: PendenciaCatalogo,
    itens: ItemOfertaCatalogo[],
    recado: string | null = null,
): Promise<DesfechoCatalogo> => {
    const { guardados, conflitos } = await guardar(empresaId, itens);

    return {
        tipo: "respondida",
        resposta: juntar(
            guardados.length > 0 && CatalogoTextoUtil.montarGuardados(guardados),
            recado,
            conflitos.length > 0 && CatalogoTextoUtil.montarConflitos(conflitos),
        ),
        pendencia: conflitos.length > 0 ? { ...oferta, itens: conflitos } : null,
    };
};

const seguir = (prefixo: string | null): DesfechoCatalogo => {
    return { tipo: "segue", prefixo, nota: CatalogoTextoUtil.NOTA_ATENDIDO, manter_oferta: false };
};

/** Parte do catálogo numa mensagem que também pede outra coisa. */
const atenderESeguir = async (
    empresaId: string,
    { decisao }: RespostaIa,
    selecionados: ItemOfertaCatalogo[] | null,
): Promise<DesfechoCatalogo> => {
    if (decisao === "recusar") {
        return seguir(CatalogoTextoUtil.NAO_GUARDEI);
    }

    if (decisao === "guardar" && selecionados) {
        const { guardados, conflitos } = await guardar(empresaId, selecionados);

        return seguir(
            juntar(
                guardados.length > 0 && CatalogoTextoUtil.montarGuardados(guardados),
                conflitos.length > 0 && CatalogoTextoUtil.montarNaoGuardados(conflitos),
            ),
        );
    }

    return seguir(decisao === "guardar" || decisao === "perguntar" ? CatalogoTextoUtil.DUVIDA : null);
};

const interpretar = async (
    conversa: Conversa,
    oferta: PendenciaCatalogo,
    pendentes: MensagemPendente[],
): Promise<DesfechoCatalogo> => {
    const { empresa_id } = conversa;
    const anteriores = await ConversaUtil.listarAnteriores(conversa.id, pendentes);
    const saida = await IaUtil.executar(
        TarefaIa.RESPOSTA_CATALOGO,
        {
            texto: `${CatalogoTextoUtil.descreverOferta(oferta.itens)}${EntradaIaUtil.montarHistorico(anteriores)}${EntradaIaUtil.montarMensagens(pendentes)}`,
            imagens: [],
        },
        { empresa_id },
    );
    const { decisao } = saida;
    const selecionados = decisao === "guardar" ? selecionar(oferta.itens, saida.itens) : null;

    if (decisao === "outro_assunto" || saida.tem_outro_pedido) {
        return atenderESeguir(empresa_id, saida, selecionados);
    }

    const recado = ConversaTextoUtil.prepararFala(saida.recado);

    if (selecionados) {
        return responderGuardando(empresa_id, oferta, selecionados, recado);
    }

    if (decisao === "recusar") {
        return { tipo: "respondida", resposta: CatalogoTextoUtil.NAO_GUARDEI, pendencia: null };
    }

    const resposta =
        decisao === "nada"
            ? (recado ?? ConversaTextoUtil.DISPONIVEL)
            : (ConversaTextoUtil.prepararFala(saida.pergunta) ?? CatalogoTextoUtil.QUAIS_GUARDAR);

    return { tipo: "respondida", resposta, pendencia: oferta };
};

/**
 * Lê as mensagens como resposta à oferta de guardar preços e grava o que foi aceito; `null` quando não há oferta
 * aberta. Fora do plano, a oferta é descartada e as mensagens seguem o caminho normal.
 */
export const responder = async (
    conversa: Conversa,
    pendentes: MensagemPendente[],
): Promise<DesfechoCatalogo | null> => {
    const { empresa_id, etapa, pendencia_catalogo: oferta } = conversa;

    if (etapa !== EtapaConversa.AGUARDANDO_CATALOGO || !oferta) {
        return null;
    }

    if (!(await FuncionalidadeUtil.pode(db, empresa_id, ChaveFuncionalidade.CATALOGO_IA))) {
        return { tipo: "segue", prefixo: null, nota: "", manter_oferta: false };
    }

    if (!(await foiVista(conversa.id, oferta.chave_envio, pendentes))) {
        return { tipo: "segue", prefixo: null, nota: "", manter_oferta: true };
    }

    const todas = (condicao: (texto: string) => boolean) => {
        return pendentes.every(({ texto, midias }) => midias.length === 0 && condicao(texto));
    };

    if (todas(ComandoUtil.ehRecusa)) {
        return { tipo: "respondida", resposta: CatalogoTextoUtil.NAO_GUARDEI, pendencia: null };
    }

    if (todas(ComandoUtil.ehAceiteCatalogo)) {
        return responderGuardando(empresa_id, oferta, oferta.itens);
    }

    // Sem nada para ler ou só com "pronto", não há resposta à oferta.
    if (!EntradaIaUtil.temConteudo(pendentes) || todas((texto) => ComandoUtil.identificar(texto) === "pronto")) {
        return { tipo: "segue", prefixo: null, nota: "", manter_oferta: true };
    }

    return interpretar(conversa, oferta, pendentes);
};
