import {
    type AtribuicaoCadastro,
    type DadosCadastro,
    type DadosFormularioCadastro,
    esquemaCodigoCupom,
    extrairDigitos,
    type FiltrosEmpresas,
    montarWaId,
    PapelUsuario,
    resolverRamoOutro,
} from "@fechadin/shared";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { assinaturas, empresas, planos, planoVersoes, usuarios } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import { gerarHashSenha } from "../../utils/seguranca";
import * as AssinaturaUtil from "../assinaturas/assinatura.util";
import * as ConversaoUtil from "../conversoes/conversao.util";
import * as ConsentimentoUtil from "../privacidade/consentimento.util";

const COLUNAS_ORDENACAO = { nome: sql`lower(${empresas.nome})`, criado_em: empresas.criado_em };

const MENSAGEM_EMAIL_USADO = "Esse e-mail já tem conta. Entre ou recupere a senha.";
const MENSAGEM_WHATSAPP_USADO = "Esse WhatsApp já tem conta. Entre ou recupere a senha.";

const montarConsulta = () => {
    return db
        .select({
            id: empresas.id,
            nome: empresas.nome,
            ramo: empresas.ramo,
            ramo_outro: empresas.ramo_outro,
            wa_id: empresas.wa_id,
            email: usuarios.email,
            plano_nome: planos.nome,
            assinatura_status: assinaturas.status,
            teste_termina_em: assinaturas.teste_termina_em,
            pode_alterar_teste: sql<boolean>`${assinaturas.teste_termina_em} is not null
                and ${assinaturas.periodo_termina_em} is null
                and ${assinaturas.provedor_assinatura_id} is null`,
            cortesia: assinaturas.cortesia,
            bloqueio_manual: sql<boolean>`${assinaturas.bloqueio_manual_em} is not null`,
            criado_em: empresas.criado_em,
        })
        .from(empresas)
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .innerJoin(assinaturas, eq(assinaturas.empresa_id, empresas.id))
        .innerJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id))
        .innerJoin(planos, eq(planos.id, planoVersoes.plano_id));
};

/** Todas as empresas, para o painel administrativo; busca por nome, e-mail ou WhatsApp. */
export const listar = async (filtros: FiltrosEmpresas) => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = montarConsulta()
        .where(
            or(
                contemTexto(empresas.nome, filtros.busca),
                contemTexto(usuarios.email, filtros.busca),
                contemTexto(empresas.wa_id, extrairDigitos(filtros.busca)),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), asc(empresas.id))
        .$dynamic();

    return paginar(consulta, filtros);
};

/** Lança `ErroApi` 404 quando a empresa não existe. */
export const buscar = async (empresaId: string) => {
    const [empresa] = await montarConsulta().where(eq(empresas.id, empresaId));

    if (!empresa) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }

    return empresa;
};

/** Lança 422 quando o e-mail ou o WhatsApp já pertence a uma conta. */
export const garantirDisponivel = async ({ email, whatsapp }: Pick<DadosCadastro, "email" | "whatsapp">) => {
    const [usuario] = await db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(eq(usuarios.email, email.toLowerCase()));

    if (usuario) {
        throw new ErroApi(422, MENSAGEM_EMAIL_USADO);
    }

    const [empresa] = await db
        .select({ id: empresas.id })
        .from(empresas)
        .where(eq(empresas.wa_id, montarWaId(whatsapp)));

    if (empresa) {
        throw new ErroApi(422, MENSAGEM_WHATSAPP_USADO);
    }
};

type Visitante = { ip: string; user_agent: string | null };

type DadosNovaEmpresa = DadosFormularioCadastro &
    Pick<DadosCadastro, "origem" | "cupom"> & { atribuicao?: AtribuicaoCadastro };

/**
 * Cria empresa, usuário dono, aceites, atribuição do anúncio e assinatura; devolve os ids criados. O cadastro feito
 * na conversa vem com o id da mensagem que aceitou os documentos, e a senha dele é provisória.
 */
export const cadastrar = async (
    transacao: Transacao,
    dados: DadosNovaEmpresa,
    origemAceite: Visitante | { message_id: string },
) => {
    const peloWhatsapp = "message_id" in origemAceite;

    const [empresa] = await transacao
        .insert(empresas)
        .values({
            nome: dados.nome,
            ramo: dados.ramo,
            ramo_outro: resolverRamoOutro(dados),
            wa_id: montarWaId(dados.whatsapp),
            origem: dados.origem,
            cupom_cadastro: esquemaCodigoCupom.safeParse(dados.cupom ?? "").data ?? null,
        })
        .onConflictDoNothing()
        .returning({ id: empresas.id });

    if (!empresa) {
        throw new ErroApi(422, MENSAGEM_WHATSAPP_USADO);
    }

    const [usuario] = await transacao
        .insert(usuarios)
        .values({
            empresa_id: empresa.id,
            nome: dados.nome,
            email: dados.email.toLowerCase(),
            senha_hash: await gerarHashSenha(dados.senha),
            senha_provisoria: peloWhatsapp,
            papel: PapelUsuario.DONO,
        })
        .onConflictDoNothing()
        .returning({ id: usuarios.id });

    if (!usuario) {
        throw new ErroApi(422, MENSAGEM_EMAIL_USADO);
    }

    await ConsentimentoUtil.registrar(
        transacao,
        usuario.id,
        peloWhatsapp ? { message_id: origemAceite.message_id } : { ip: origemAceite.ip },
    );

    if (dados.atribuicao && !peloWhatsapp) {
        await ConversaoUtil.registrarAtribuicao(transacao, empresa.id, dados.atribuicao, origemAceite);
    }

    await AssinaturaUtil.criar(transacao, empresa.id, dados.plano_id);

    return { usuario_id: usuario.id, empresa_id: empresa.id };
};
