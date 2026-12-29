import { formatarNumeroOrcamento, TipoEventoOrcamento } from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { empresas, orcamentoEventos, orcamentos, orcamentoVersoes } from "../../db/schema";
import { type MensagemTemplate, TemplateWhatsapp } from "../../integracoes/whatsapp/whatsapp";

const TEMPLATES: Partial<Record<TipoEventoOrcamento, TemplateWhatsapp>> = {
    [TipoEventoOrcamento.VISUALIZADO]: TemplateWhatsapp.ORCAMENTO_VISUALIZADO,
    [TipoEventoOrcamento.APROVADO]: TemplateWhatsapp.ORCAMENTO_APROVADO,
    [TipoEventoOrcamento.ALTERACAO_SOLICITADA]: TemplateWhatsapp.ALTERACAO_SOLICITADA,
    [TipoEventoOrcamento.PAGAMENTO_RECEBIDO]: TemplateWhatsapp.PAGAMENTO_RECEBIDO,
};

/** Mensagem que avisa a empresa do evento; `null` quando ele não gera aviso ou não existe mais. */
export const montar = async (empresaId: string, orcamentoEventoId: string): Promise<MensagemTemplate | null> => {
    const [evento] = await db
        .select({
            tipo: orcamentoEventos.tipo,
            nome: orcamentoEventos.nome,
            mensagem: orcamentoEventos.mensagem,
            wa_id: empresas.wa_id,
            conteudo: orcamentoVersoes.conteudo,
        })
        .from(orcamentoEventos)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoEventos.orcamento_id))
        .innerJoin(empresas, eq(empresas.id, orcamentos.empresa_id))
        .innerJoin(
            orcamentoVersoes,
            and(
                eq(orcamentoVersoes.orcamento_id, orcamentos.id),
                eq(orcamentoVersoes.hash, orcamentoEventos.versao_hash),
            ),
        )
        .where(and(eq(orcamentoEventos.id, orcamentoEventoId), eq(orcamentos.empresa_id, empresaId)));
    const template = evento && TEMPLATES[evento.tipo];

    if (!template) {
        return null;
    }

    const { tipo, nome, mensagem, wa_id, conteudo } = evento;
    const quem = nome ?? conteudo.cliente.nome;
    const numero = formatarNumeroOrcamento(conteudo.numero);
    const pagamento = tipo === TipoEventoOrcamento.PAGAMENTO_RECEBIDO;

    return { wa_id, template, parametros: pagamento ? [quem, mensagem!, numero] : [quem, numero] };
};
