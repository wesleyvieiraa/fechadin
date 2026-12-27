import {
    type ConfiguracaoConversa,
    DirecaoMensagem,
    type EtapaConversa,
    StatusAssinatura,
    StatusMidia,
    TipoMensagem,
    TipoMidia,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { redis } from "../../config/redis";
import { db, type Transacao } from "../../db/conexao";
import { assinaturas, conversas, empresas, mensagens, midias } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import type { MensagemRecebida } from "../../integracoes/whatsapp/whatsapp";
import { ErroApi } from "../../utils/erros";
import { gerarHmac } from "../../utils/seguranca";
import * as CadastroWhatsappUtil from "../cadastro/cadastro-whatsapp.util";
import * as MidiaUtil from "../midias/midia.util";
import * as ComandoUtil from "./comando.util";
import * as ConfiguracaoRespostaUtil from "./configuracao-resposta.util";
import type { MotivoSemAcesso } from "./conversa-texto.util";

const MAXIMO_LINKS = 3;
const MAXIMO_MENSAGENS_POR_HORA = 200;
const MAXIMO_MENSAGENS_CADASTRO_POR_HORA = 60;
const LIMITE_TEXTO = 10_000;
const UMA_HORA_SEGUNDOS = 60 * 60;
const UM_DIA_SEGUNDOS = 24 * UMA_HORA_SEGUNDOS;

const STATUS_SEM_ACESSO: StatusAssinatura[] = [StatusAssinatura.BLOQUEADA, StatusAssinatura.CANCELADA];

/** O que fazer com a mensagem depois de gravada. */
export type Recebida =
    | { sem_acesso: MotivoSemAcesso; wa_id: string }
    | { cadastro: { wa_id: string; message_id: string; texto: string } }
    | { mensagem_id: string; midia_ids: string[]; imediata: boolean; resposta_curta: boolean };

/** Lança 400 quando o corpo não é JSON. */
export const converterJson = (corpo: Buffer): unknown => {
    try {
        return JSON.parse(corpo.toString("utf8"));
    } catch {
        throw new ErroApi(400, "Corpo inválido.");
    }
};

const extrairLinks = (texto: string): string[] => {
    const enderecos = texto.match(/https?:\/\/[^\s<>"]+/gi) ?? [];
    const limpos = enderecos.map((endereco) => endereco.replace(/[).,;!?]+$/, ""));

    return [...new Set(limpos)].filter((endereco) => URL.canParse(endereco)).slice(0, MAXIMO_LINKS);
};

/** `true` uma vez por dia para cada número e motivo. */
const podeAvisar = async (waId: string, motivo: MotivoSemAcesso): Promise<boolean> => {
    const chave = `whatsapp:sem_acesso:${motivo}:${gerarHmac(waId)}`;

    return (await redis.set(chave, "1", "EX", UM_DIA_SEGUNDOS, "NX")) === "OK";
};

const passouDoLimite = async (dono: string, maximo: number): Promise<boolean> => {
    const chave = `limite:whatsapp:${dono}`;
    const respostas = await redis.multi().incr(chave).expire(chave, UMA_HORA_SEGUNDOS, "NX").exec();

    return Number(respostas?.[0]?.[1]) > maximo;
};

const obterConversa = async (transacao: Transacao, empresaId: string) => {
    const [conversa] = await transacao
        .insert(conversas)
        .values({ empresa_id: empresaId, ultima_mensagem_em: new Date() })
        .onConflictDoUpdate({ target: conversas.empresa_id, set: { ultima_mensagem_em: new Date() } })
        .returning({ id: conversas.id, etapa: conversas.etapa, configuracao: conversas.configuracao });

    return conversa!;
};

const identificarTipo = ({ midia, nao_suportada }: MensagemRecebida): TipoMensagem => {
    return nao_suportada ? TipoMensagem.NAO_SUPORTADA : (midia?.tipo ?? TipoMensagem.TEXTO);
};

const identificarMidia = ({ midia }: MensagemRecebida): ConfiguracaoRespostaUtil.MidiaResposta => {
    return midia && (midia.mime.startsWith("image/") ? "imagem" : "outra");
};

/** Comandos e respostas à configuração inicial saem sem esperar outras mensagens. */
const ehImediata = (
    texto: string,
    midia: ConfiguracaoRespostaUtil.MidiaResposta,
    conversa: { etapa: EtapaConversa; configuracao: ConfiguracaoConversa | null },
): boolean => {
    return (
        ComandoUtil.ehImediato(texto, conversa.etapa) ||
        ConfiguracaoRespostaUtil.interpretar(conversa, texto, midia) !== null
    );
};

/** Arquivo da mensagem, já guardado quando veio junto, e os links do texto. */
const montarMidias = async (
    empresaId: string,
    { texto, midia }: MensagemRecebida,
): Promise<Omit<typeof midias.$inferInsert, "mensagem_id">[]> => {
    const comum = { empresa_id: empresaId, expira_em: MidiaUtil.calcularExpiracao() };
    const links = extrairLinks(texto).map((url) => ({ ...comum, id: uuidv7(), tipo: TipoMidia.LINK, url }));

    if (!midia) {
        return links;
    }

    const id = uuidv7();
    const { conteudo, mime, nome_arquivo, provedor_midia_id, tipo } = midia;
    const chave = conteudo && (await ArmazenamentoUtil.enviarMidia(empresaId, id, { conteudo, tipo: mime }));

    return [
        { ...comum, id, tipo, mime, nome_arquivo, provedor_midia_id, chave, tamanho_bytes: conteudo?.length },
        ...links,
    ];
};

/** `undefined` quando a mensagem é nova e `null` quando ela já foi respondida. */
const buscarExistente = async (empresaId: string, messageId: string): Promise<Recebida | null | undefined> => {
    const [mensagem] = await db
        .select({
            id: mensagens.id,
            texto: mensagens.texto,
            processada_em: mensagens.processada_em,
            etapa: conversas.etapa,
            configuracao: conversas.configuracao,
        })
        .from(mensagens)
        .innerJoin(conversas, eq(conversas.id, mensagens.conversa_id))
        .where(and(eq(mensagens.message_id, messageId), eq(conversas.empresa_id, empresaId)));

    if (!mensagem) {
        return undefined;
    }

    if (mensagem.processada_em) {
        return null;
    }

    const pendentes = await db
        .select({ id: midias.id })
        .from(midias)
        .where(and(eq(midias.mensagem_id, mensagem.id), eq(midias.status, StatusMidia.PENDENTE)));

    return {
        mensagem_id: mensagem.id,
        midia_ids: pendentes.map(({ id }) => id),
        imediata: ehImediata(mensagem.texto, pendentes.length > 0 ? "outra" : null, mensagem),
        resposta_curta: pendentes.length === 0 && ComandoUtil.ehRespostaCurta(mensagem.texto, mensagem.etapa),
    };
};

const limparTexto = (texto: string) => texto.replaceAll("\u0000", "").trim().slice(0, LIMITE_TEXTO);

/** Número brasileiro continua o cadastro na conversa; os outros recebem o endereço do site uma vez por dia. */
const receberSemConta = async ({ wa_id, message_id, texto }: MensagemRecebida): Promise<Recebida | null> => {
    if (!CadastroWhatsappUtil.podeCadastrar(wa_id)) {
        return (await podeAvisar(wa_id, "cadastro")) ? { sem_acesso: "cadastro", wa_id } : null;
    }

    return (await passouDoLimite(`numero:${gerarHmac(wa_id)}`, MAXIMO_MENSAGENS_CADASTRO_POR_HORA))
        ? null
        : { cadastro: { wa_id, message_id, texto: limparTexto(texto) } };
};

/**
 * Grava a mensagem na conversa da empresa dona do número. A repetida não é gravada de novo, mas volta para a
 * fila enquanto não for processada. Devolve `null` quando não há mais nada a fazer.
 */
export const receber = async (recebida: MensagemRecebida): Promise<Recebida | null> => {
    const { message_id, wa_id } = recebida;

    if (await CadastroWhatsappUtil.jaRespondida(message_id)) {
        return null;
    }

    const [empresa] = await db
        .select({ id: empresas.id, status: assinaturas.status })
        .from(empresas)
        .leftJoin(assinaturas, eq(assinaturas.empresa_id, empresas.id))
        .where(eq(empresas.wa_id, wa_id));

    if (!empresa) {
        return receberSemConta(recebida);
    }

    if (!empresa.status || STATUS_SEM_ACESSO.includes(empresa.status)) {
        return (await podeAvisar(wa_id, "assinatura")) ? { sem_acesso: "assinatura", wa_id } : null;
    }

    const existente = await buscarExistente(empresa.id, message_id);

    if (existente !== undefined) {
        return existente;
    }

    if (await passouDoLimite(`empresa:${empresa.id}`, MAXIMO_MENSAGENS_POR_HORA)) {
        return null;
    }

    const novasMidias = await montarMidias(empresa.id, recebida);
    const texto = limparTexto(recebida.texto);

    return db.transaction(async (transacao) => {
        const conversa = await obterConversa(transacao, empresa.id);
        const [mensagem] = await transacao
            .insert(mensagens)
            .values({
                conversa_id: conversa.id,
                message_id,
                direcao: DirecaoMensagem.ENTRADA,
                tipo: identificarTipo(recebida),
                texto,
            })
            .onConflictDoNothing()
            .returning({ id: mensagens.id });

        if (!mensagem) {
            return null;
        }

        if (novasMidias.length > 0) {
            await transacao.insert(midias).values(novasMidias.map((midia) => ({ ...midia, mensagem_id: mensagem.id })));
        }

        return {
            mensagem_id: mensagem.id,
            midia_ids: novasMidias.map(({ id }) => id!),
            imediata: ehImediata(texto, identificarMidia(recebida), conversa),
            resposta_curta: novasMidias.length === 0 && ComandoUtil.ehRespostaCurta(texto, conversa.etapa),
        };
    });
};
