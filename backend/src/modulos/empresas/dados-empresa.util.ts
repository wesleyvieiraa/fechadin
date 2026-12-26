import {
    type DadosCondicoesEmpresa,
    type DadosContatoEmpresa,
    type DadosEmpresa,
    type DadosMarcaEmpresa,
    type LogoEnviado,
    resolverRamoOutro,
} from "@fechadin/shared";
import { and, eq, isNull } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { empresaConfiguracoes, empresas, templates } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import * as LogoUtil from "./logo.util";

export const buscar = async (empresaId: string): Promise<DadosEmpresa> => {
    const [empresa] = await db
        .select({
            nome: empresas.nome,
            ramo: empresas.ramo,
            ramo_outro: empresas.ramo_outro,
            wa_id: empresas.wa_id,
            documento: empresas.documento,
            telefone: empresas.telefone,
            email: empresas.email,
            cep: empresas.cep,
            logradouro: empresas.logradouro,
            numero: empresas.numero,
            complemento: empresas.complemento,
            bairro: empresas.bairro,
            cidade: empresas.cidade,
            uf: empresas.uf,
            cor_principal: templates.cor_principal,
            logo_chave: templates.logo_chave,
            pagamento_padrao: empresaConfiguracoes.pagamento_padrao,
            parcelas_padrao: empresaConfiguracoes.parcelas_padrao,
            acrescimo_padrao_percentual: empresaConfiguracoes.acrescimo_padrao_percentual,
            validade_padrao_dias: empresaConfiguracoes.validade_padrao_dias,
            observacoes_padrao: empresaConfiguracoes.observacoes_padrao,
        })
        .from(empresas)
        .leftJoin(templates, eq(templates.empresa_id, empresas.id))
        .leftJoin(empresaConfiguracoes, eq(empresaConfiguracoes.empresa_id, empresas.id))
        .where(eq(empresas.id, empresaId));

    if (!empresa) {
        throw new Error("Empresa da sessão não encontrada.");
    }

    const { logo_chave, ...dados } = empresa;

    return { ...dados, logo_url: logo_chave && (await ArmazenamentoUtil.assinarUrl(logo_chave)) };
};

export const salvarMarca = async (transacao: Transacao, empresaId: string, dados: DadosMarcaEmpresa) => {
    const { cor_principal, documento, ...dadosEmpresa } = dados;

    await transacao
        .update(empresas)
        .set({ ...dadosEmpresa, documento: documento || null, ramo_outro: resolverRamoOutro(dados) })
        .where(eq(empresas.id, empresaId));
    await transacao
        .insert(templates)
        .values({ empresa_id: empresaId, cor_principal })
        .onConflictDoUpdate({ target: templates.empresa_id, set: { cor_principal, atualizado_em: new Date() } });
};

/** Troca só a cor principal; o resto do modelo continua. */
export const salvarCor = async (empresaId: string, corPrincipal: string) => {
    await db
        .insert(templates)
        .values({ empresa_id: empresaId, cor_principal: corPrincipal })
        .onConflictDoUpdate({
            target: templates.empresa_id,
            set: { cor_principal: corPrincipal, atualizado_em: new Date() },
        });
};

type CamposAvulsos = Partial<
    Pick<
        typeof empresas.$inferInsert,
        "documento" | "telefone" | "email" | "cep" | "logradouro" | "numero" | "bairro" | "cidade" | "uf"
    >
>;

/** Grava só os campos informados, já validados. */
export const salvarCampos = async (empresaId: string, campos: CamposAvulsos) => {
    await db.update(empresas).set(campos).where(eq(empresas.id, empresaId));
};

export const salvarContato = async (empresaId: string, dados: DadosContatoEmpresa) => {
    await db
        .update(empresas)
        .set({
            ...dados,
            email: dados.email || null,
            cep: dados.cep || null,
            logradouro: dados.logradouro || null,
            numero: dados.numero || null,
            complemento: dados.complemento || null,
            bairro: dados.bairro || null,
        })
        .where(eq(empresas.id, empresaId));
};

export const salvarCondicoes = async (empresaId: string, dados: DadosCondicoesEmpresa) => {
    const condicoes = {
        ...dados,
        parcelas_padrao: dados.parcelas_padrao ?? null,
        acrescimo_padrao_percentual: dados.acrescimo_padrao_percentual ?? null,
        observacoes_padrao: dados.observacoes_padrao || null,
    };

    await db
        .insert(empresaConfiguracoes)
        .values({ empresa_id: empresaId, ...condicoes })
        .onConflictDoUpdate({
            target: empresaConfiguracoes.empresa_id,
            set: { ...condicoes, atualizado_em: new Date() },
        });
};

/** Não faz nada enquanto a empresa não tem as condições padrão. */
export const salvarObservacoes = async (empresaId: string, observacoes: string) => {
    await db
        .update(empresaConfiguracoes)
        .set({ observacoes_padrao: observacoes })
        .where(eq(empresaConfiguracoes.empresa_id, empresaId));
};

/** Troca a chave do logo e devolve a anterior; a linha fica travada até o fim da transação. */
const trocarChaveLogo = (empresaId: string, logoChave: string | null) => {
    return db.transaction(async (transacao) => {
        await transacao.insert(templates).values({ empresa_id: empresaId }).onConflictDoNothing();

        const [template] = await transacao
            .select({ logo_chave: templates.logo_chave })
            .from(templates)
            .where(eq(templates.empresa_id, empresaId))
            .for("update");

        await transacao.update(templates).set({ logo_chave: logoChave }).where(eq(templates.empresa_id, empresaId));

        return template?.logo_chave;
    });
};

/** Uma falha aqui deixa só um arquivo sem uso na pasta da empresa, e não desfaz a troca já gravada. */
const removerLogoAnterior = async (chave: string | null | undefined) => {
    if (chave) {
        await ArmazenamentoUtil.remover(chave).catch(() => undefined);
    }
};

/** Grava o arquivo novo antes do banco e o apaga se o banco falhar; o antigo sai só depois do commit. */
export const trocarLogo = async (empresaId: string, arquivo: Buffer): Promise<LogoEnviado> => {
    const conteudo = await LogoUtil.preparar(arquivo);
    const corSugerida = await LogoUtil.extrairCor(conteudo);
    const chave = await ArmazenamentoUtil.enviarLogo(empresaId, conteudo);

    const chaveAnterior = await trocarChaveLogo(empresaId, chave).catch(async (erro: unknown) => {
        await ArmazenamentoUtil.remover(chave);

        throw erro;
    });

    await removerLogoAnterior(chaveAnterior);

    return { logo_url: await ArmazenamentoUtil.assinarUrl(chave), cor_sugerida: corSugerida };
};

export const removerLogo = async (empresaId: string) => {
    await removerLogoAnterior(await trocarChaveLogo(empresaId, null));
};

/** Mantém a data do primeiro encerramento. */
export const encerrarAssistente = async (empresaId: string) => {
    await db
        .update(empresas)
        .set({ assistente_encerrado_em: new Date() })
        .where(and(eq(empresas.id, empresaId), isNull(empresas.assistente_encerrado_em)));
};
