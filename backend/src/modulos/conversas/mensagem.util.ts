import {
    ChaveFuncionalidade,
    DirecaoMensagem,
    formatarNumeroOrcamento,
    FormatoPdf,
    TipoMensagem,
} from "@fechadin/shared";
import { and, asc, eq, gt, isNotNull, isNull } from "drizzle-orm";

import { env } from "../../config/env";
import { db, type Db, type Transacao } from "../../db/conexao";
import { conversas, empresas, mensagens, orcamentos, orcamentoVersoes } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as TemplateUtil from "../templates/template.util";
import * as ConversaTextoUtil from "./conversa-texto.util";

/** Depois disto, a resposta que não saiu é abandonada. */
const VALIDADE_SAIDA_MS = 12 * 60 * 60 * 1000;

type Saida = { conversa_id: string; chave_envio: string; texto?: string; orcamento_versao_id?: string };

/** Grava a resposta para envio; a mesma `chave_envio` entra uma vez só. */
export const gravarSaida = async (transacao: Db | Transacao, { orcamento_versao_id, ...saida }: Saida) => {
    await transacao
        .insert(mensagens)
        .values({
            ...saida,
            orcamento_versao_id,
            direcao: DirecaoMensagem.SAIDA,
            tipo: orcamento_versao_id ? TipoMensagem.DOCUMENTO : TipoMensagem.TEXTO,
        })
        .onConflictDoNothing();
};

type SaidaPendente = { id: string; orcamento_versao_id: string | null; pdf_pronto: boolean };

/** Respostas da conversa que ainda não saíram, na ordem. */
export const listarSaidasPendentes = async (conversaId: string): Promise<SaidaPendente[]> => {
    const pendentes = await db
        .select({
            id: mensagens.id,
            orcamento_versao_id: mensagens.orcamento_versao_id,
            pdf_chave: orcamentoVersoes.pdf_chave,
        })
        .from(mensagens)
        .leftJoin(orcamentoVersoes, eq(orcamentoVersoes.id, mensagens.orcamento_versao_id))
        .where(
            and(
                eq(mensagens.conversa_id, conversaId),
                eq(mensagens.direcao, DirecaoMensagem.SAIDA),
                isNull(mensagens.processada_em),
                gt(mensagens.criado_em, new Date(Date.now() - VALIDADE_SAIDA_MS)),
            ),
        )
        .orderBy(asc(mensagens.criado_em), asc(mensagens.id));

    return pendentes.map(({ pdf_chave, ...mensagem }) => ({ ...mensagem, pdf_pronto: pdf_chave !== null }));
};

/** Mensagem que leva o PDF da versão e ainda não saiu; `undefined` para orçamento feito fora da conversa. */
export const buscarEnvioDaVersao = async (orcamentoVersaoId: string) => {
    const [mensagem] = await db
        .select({ id: mensagens.id, conversa_id: mensagens.conversa_id })
        .from(mensagens)
        .where(and(eq(mensagens.orcamento_versao_id, orcamentoVersaoId), isNull(mensagens.processada_em)));

    return mensagem;
};

/** Troca o envio do PDF que não ficou pronto por um aviso e devolve o id dele. */
export const trocarPorAvisoDeFalha = async (mensagemId: string) => {
    await db
        .update(mensagens)
        .set({ tipo: TipoMensagem.TEXTO, orcamento_versao_id: null, texto: ConversaTextoUtil.FALHA_PDF })
        .where(and(eq(mensagens.id, mensagemId), isNull(mensagens.processada_em)));
};

const enviarDocumento = async (waId: string, orcamentoVersaoId: string): Promise<string | null> => {
    const [versao] = await db
        .select({
            empresa_id: orcamentos.empresa_id,
            conteudo: orcamentoVersoes.conteudo,
            pdf_chave: orcamentoVersoes.pdf_chave,
            pdf_celular_chave: orcamentoVersoes.pdf_celular_chave,
            token: orcamentoVersoes.token,
        })
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(and(eq(orcamentoVersoes.id, orcamentoVersaoId), isNotNull(orcamentoVersoes.pdf_chave)));

    if (!versao) {
        throw new Error("O PDF da mensagem ainda não existe.");
    }

    const { numero, cliente, total_centavos } = versao.conteudo;
    const [temLink, { formato_envio }] = await Promise.all([
        FuncionalidadeUtil.pode(db, versao.empresa_id, ChaveFuncionalidade.LINK_APROVACAO),
        TemplateUtil.buscarVigente(versao.empresa_id),
    ]);
    const chaveCelular = formato_envio === FormatoPdf.CELULAR ? versao.pdf_celular_chave : null;

    return canalMensagem.enviarDocumento({
        wa_id: waId,
        nome_arquivo: `Orçamento ${formatarNumeroOrcamento(numero).replace("Nº ", "")}.pdf`,
        mime: "application/pdf",
        conteudo: await ArmazenamentoUtil.ler(chaveCelular ?? versao.pdf_chave!),
        legenda: ConversaTextoUtil.montarLegenda({
            numero,
            cliente_nome: cliente.nome,
            total_centavos,
            link: temLink ? new URL(`/o/${versao.token}`, env.APP_URL).href : null,
        }),
    });
};

/** Manda a resposta gravada e guarda o id dela; a que já saiu não vai de novo. */
export const enviar = async (mensagemId: string) => {
    const [mensagem] = await db
        .select({
            texto: mensagens.texto,
            orcamento_versao_id: mensagens.orcamento_versao_id,
            processada_em: mensagens.processada_em,
            wa_id: empresas.wa_id,
        })
        .from(mensagens)
        .innerJoin(conversas, eq(conversas.id, mensagens.conversa_id))
        .innerJoin(empresas, eq(empresas.id, conversas.empresa_id))
        .where(and(eq(mensagens.id, mensagemId), eq(mensagens.direcao, DirecaoMensagem.SAIDA)));

    if (!mensagem || mensagem.processada_em) {
        return;
    }

    const { wa_id, texto, orcamento_versao_id } = mensagem;
    const messageId = orcamento_versao_id
        ? await enviarDocumento(wa_id, orcamento_versao_id)
        : await canalMensagem.enviarTexto({ wa_id, texto });

    await db
        .update(mensagens)
        .set({ message_id: messageId, processada_em: new Date() })
        .where(eq(mensagens.id, mensagemId));
};
