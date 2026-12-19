import {
    formatarCentavos,
    formatarDia,
    obterInicioDoDiaBrasilia,
    StatusAssinatura,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { assinaturas, empresas, faturas } from "../../db/schema";
import { type MensagemTemplate, TemplateWhatsapp } from "../../integracoes/whatsapp/whatsapp";
import * as AssinaturaUtil from "./assinatura.util";
import type { AvisoAssinatura } from "./atraso.util";
import * as FaturaUtil from "./fatura.util";

const URL_ASSINATURA = `${env.APP_URL}/ajustes/assinatura`;

/** Mensagem do atraso ou do bloqueio; `null` quando a situação já mudou. */
export const montar = async (empresaId: string, aviso: AvisoAssinatura): Promise<MensagemTemplate | null> => {
    const [registro] = await db
        .select({ assinatura: assinaturas, wa_id: empresas.wa_id })
        .from(assinaturas)
        .innerJoin(empresas, eq(empresas.id, assinaturas.empresa_id))
        .where(eq(assinaturas.empresa_id, empresaId));

    if (registro?.assinatura.status !== aviso) {
        return null;
    }

    const { assinatura, wa_id } = registro;
    const { plano_nome } = await AssinaturaUtil.buscarVersao(db, assinatura.plano_versao_id);

    if (aviso === StatusAssinatura.BLOQUEADA) {
        return { wa_id, template: TemplateWhatsapp.ASSINATURA_BLOQUEADA, parametros: [plano_nome, URL_ASSINATURA] };
    }

    const limite = formatarDia(
        AssinaturaUtil.calcularBloqueio(AssinaturaUtil.obterFimAcesso(assinatura)!).toISOString(),
    );
    const pendentes = await FaturaUtil.listarPendentesDaTela(empresaId);
    const fatura = pendentes.find(({ tipo }) => tipo === TipoFatura.ASSINATURA);

    return fatura
        ? {
              wa_id,
              template: TemplateWhatsapp.FATURA_VENCENDO,
              parametros: [plano_nome, formatarCentavos(fatura.valor_centavos), limite, fatura.url_pagamento],
          }
        : { wa_id, template: TemplateWhatsapp.TESTE_TERMINOU, parametros: [plano_nome, limite, URL_ASSINATURA] };
};

/** Mensagem com o endereço de pagamento; `null` quando a fatura não está mais em aberto. */
export const montarCobranca = async (faturaId: string): Promise<MensagemTemplate | null> => {
    const [fatura] = await db
        .select({
            wa_id: empresas.wa_id,
            descricao: faturas.descricao,
            valor_centavos: faturas.valor_centavos,
            vencimento: faturas.vencimento,
            url_pagamento: faturas.url_pagamento,
        })
        .from(faturas)
        .innerJoin(empresas, eq(empresas.id, faturas.empresa_id))
        .where(and(eq(faturas.id, faturaId), eq(faturas.status, StatusFatura.PENDENTE)));

    return (
        (fatura && {
            wa_id: fatura.wa_id,
            template: TemplateWhatsapp.FATURA_EM_ABERTO,
            parametros: [
                fatura.descricao,
                formatarCentavos(fatura.valor_centavos),
                formatarDia(obterInicioDoDiaBrasilia(fatura.vencimento).toISOString()),
                fatura.url_pagamento,
            ],
        }) ??
        null
    );
};
