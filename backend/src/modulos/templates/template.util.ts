import {
    type AparenciaOrcamento,
    CAMPOS_VISIVEIS_PADRAO,
    ChaveFuncionalidade,
    COR_PADRAO_MARCA,
    type DadosTemplate,
    FonteTemplate,
    FormatoPdf,
    LayoutTemplate,
    type TemplateEmpresa,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { templates } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";

type Personalizacao = Pick<AparenciaOrcamento, "layout" | "cor_secundaria" | "fonte" | "campos_visiveis">;

const PERSONALIZACAO_PADRAO: Personalizacao = {
    layout: LayoutTemplate.MODERNO,
    cor_secundaria: null,
    fonte: FonteTemplate.MODERNA,
    campos_visiveis: CAMPOS_VISIVEIS_PADRAO,
};

/** Modelo que vale para a empresa agora: o que o plano não libera volta ao padrão, sem apagar o que foi salvo. */
export const buscarVigente = async (empresaId: string) => {
    const [[template], personalizavel, semMarcaDagua] = await Promise.all([
        db.select().from(templates).where(eq(templates.empresa_id, empresaId)),
        FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.TEMPLATE_PERSONALIZADO),
        FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.SEM_MARCA_DAGUA),
    ]);
    const { layout, cor_secundaria, fonte, campos_visiveis } =
        personalizavel && template ? template : PERSONALIZACAO_PADRAO;

    return {
        layout,
        cor_principal: template?.cor_principal ?? COR_PADRAO_MARCA,
        cor_secundaria,
        fonte,
        campos_visiveis,
        formato_envio: template?.formato_envio ?? FormatoPdf.CELULAR,
        logo_chave: template?.logo_chave ?? null,
        personalizavel,
        com_marca_dagua: !semMarcaDagua,
    };
};

export const buscar = async (empresaId: string): Promise<TemplateEmpresa> => {
    const { logo_chave, ...template } = await buscarVigente(empresaId);

    return { ...template, logo_url: logo_chave && (await ArmazenamentoUtil.assinarUrl(logo_chave)) };
};

/** Grava só os campos recebidos; vale para os PDFs gerados daqui em diante. */
export const salvar = async (empresaId: string, dados: Partial<DadosTemplate>) => {
    await db
        .insert(templates)
        .values({ empresa_id: empresaId, ...dados })
        .onConflictDoUpdate({ target: templates.empresa_id, set: { ...dados, atualizado_em: new Date() } });
};
