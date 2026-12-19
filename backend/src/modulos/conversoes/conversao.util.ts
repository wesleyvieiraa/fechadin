import { type AtribuicaoCadastro, EventoConversao, PapelUsuario, StatusFatura, TipoFatura } from "@fechadin/shared";
import { and, asc, eq } from "drizzle-orm";

import { logger } from "../../config/logger";
import { db, type Transacao } from "../../db/conexao";
import { conversoesAnuncio, empresaAtribuicoes, empresas, faturas, usuarios } from "../../db/schema";
import type { ConversaoAnuncio } from "../../integracoes/anuncios/anuncios";
import { ErroConversao } from "../../integracoes/anuncios/anuncios";
import { canaisConversao } from "../../integracoes/anuncios/anuncios.fabrica";

type Visitante = { ip: string; user_agent: string | null };

/** Grava a visita do cadastro só com o consentimento de anúncios; sem ele, nada é guardado. */
export const registrarAtribuicao = async (
    transacao: Transacao,
    empresaId: string,
    atribuicao: AtribuicaoCadastro,
    visitante: Visitante,
) => {
    if (!atribuicao.consentimento_anuncios) {
        return;
    }

    await transacao.insert(empresaAtribuicoes).values({
        empresa_id: empresaId,
        gclid: atribuicao.gclid ?? null,
        gbraid: atribuicao.gbraid ?? null,
        wbraid: atribuicao.wbraid ?? null,
        fbc: atribuicao.fbc ?? null,
        fbp: atribuicao.fbp ?? null,
        ip: visitante.ip,
        user_agent: visitante.user_agent,
        evento_cadastro_id: atribuicao.evento_id,
    });
};

/** Primeira fatura de assinatura paga: é ela que conta como conversão de assinatura. */
const buscarPrimeiraAssinaturaPaga = async (empresaId: string) => {
    const [fatura] = await db
        .select({ id: faturas.id, valor_centavos: faturas.valor_centavos, pago_em: faturas.pago_em })
        .from(faturas)
        .where(
            and(
                eq(faturas.empresa_id, empresaId),
                eq(faturas.tipo, TipoFatura.ASSINATURA),
                eq(faturas.status, StatusFatura.PAGA),
            ),
        )
        .orderBy(asc(faturas.pago_em), asc(faturas.id))
        .limit(1);

    return fatura ?? null;
};

/** Monta a conversão; `null` quando a empresa não tem atribuição ou o evento ainda não aconteceu. */
const montarConversao = async (empresaId: string, evento: EventoConversao): Promise<ConversaoAnuncio | null> => {
    const [dados] = await db
        .select({
            atribuicao: empresaAtribuicoes,
            wa_id: empresas.wa_id,
            email: usuarios.email,
        })
        .from(empresaAtribuicoes)
        .innerJoin(empresas, eq(empresas.id, empresaAtribuicoes.empresa_id))
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .where(eq(empresaAtribuicoes.empresa_id, empresaId));

    if (!dados) {
        return null;
    }

    const { atribuicao } = dados;
    const base = {
        evento,
        empresa_id: empresaId,
        email: dados.email,
        telefone: dados.wa_id,
        ip: atribuicao.ip,
        user_agent: atribuicao.user_agent,
        gclid: atribuicao.gclid,
        gbraid: atribuicao.gbraid,
        wbraid: atribuicao.wbraid,
        fbc: atribuicao.fbc,
        fbp: atribuicao.fbp,
    };

    if (evento === EventoConversao.CADASTRO) {
        return {
            ...base,
            evento_id: atribuicao.evento_cadastro_id,
            ocorrido_em: atribuicao.criado_em,
            valor_centavos: null,
        };
    }

    const fatura = await buscarPrimeiraAssinaturaPaga(empresaId);

    if (!fatura) {
        return null;
    }

    return {
        ...base,
        evento_id: fatura.id,
        ocorrido_em: fatura.pago_em ?? new Date(),
        valor_centavos: fatura.valor_centavos,
    };
};

const listarJaEnviadas = async (empresaId: string, evento: EventoConversao) => {
    const registros = await db
        .select({ plataforma: conversoesAnuncio.plataforma })
        .from(conversoesAnuncio)
        .where(and(eq(conversoesAnuncio.empresa_id, empresaId), eq(conversoesAnuncio.evento, evento)));

    return new Set(registros.map((registro) => registro.plataforma));
};

/**
 * Envia a conversão a cada plataforma configurada que ainda não a recebeu. Uma plataforma com falha não impede as
 * outras; falha temporária é lançada no fim para o job tentar de novo, e recusa definitiva só vai para o log.
 */
export const enviar = async (empresaId: string, evento: EventoConversao) => {
    const conversao = await montarConversao(empresaId, evento);

    if (!conversao) {
        return;
    }

    const jaEnviadas = await listarJaEnviadas(empresaId, evento);
    const errosTemporarios: Error[] = [];

    for (const canal of canaisConversao) {
        if (jaEnviadas.has(canal.plataforma) || !canal.configurado() || !canal.aceita(conversao)) {
            continue;
        }

        try {
            await canal.enviar(conversao);
            await db
                .insert(conversoesAnuncio)
                .values({ empresa_id: empresaId, evento, plataforma: canal.plataforma })
                .onConflictDoNothing();
        } catch (erro) {
            if (erro instanceof ErroConversao && erro.definitivo) {
                logger.warn({ empresa_id: empresaId, evento, erro: erro.message }, "conversão recusada");
                continue;
            }

            errosTemporarios.push(erro as Error);
        }
    }

    if (errosTemporarios.length > 0) {
        throw new AggregateError(errosTemporarios, "Conversão não enviada a todas as plataformas.");
    }
};
