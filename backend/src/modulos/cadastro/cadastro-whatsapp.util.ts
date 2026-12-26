import {
    esquemaDadosCadastro,
    esquemaWhatsapp,
    NOMES_RAMO_ATIVIDADE,
    RamoAtividade,
    TAMANHO_MAXIMO_RAMO_OUTRO,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { conversas, empresas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { cifrar, decifrar, gerarHmac, gerarSenhaProvisoria } from "../../utils/seguranca";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as ComandoUtil from "../conversas/comando.util";
import * as ConfiguracaoConversaUtil from "../conversas/configuracao-conversa.util";
import * as EmpresaUtil from "../empresas/empresa.util";
import * as PlanoUtil from "../planos/plano.util";
import * as TextoUtil from "./cadastro-whatsapp-texto.util";

const VALIDADE_CADASTRO_SEGUNDOS = 3 * 24 * 60 * 60;
const VALIDADE_MENSAGEM_SEGUNDOS = 24 * 60 * 60;
/** Outro robô do lado de lá responderia para sempre. */
const MAXIMO_INVALIDAS = 5;

const ACEITES = ["1", "sim", "aceito", "eu aceito", "concordo", "li e aceito"];
const CORRECOES = ["2", "corrigir", "nao"];

type Etapa = "nome" | "ramo" | "ramo_outro" | "email" | "plano" | "aceite";

type Cadastro = {
    etapa: Etapa;
    nome: string;
    ramo: RamoAtividade;
    ramo_outro: string;
    email: string;
    plano_id: string;
    /** Planos na ordem em que foram numerados na pergunta. */
    plano_ids: string[];
    /** Respostas seguidas que não serviram. */
    invalidas: number;
};

const CADASTRO_VAZIO: Cadastro = {
    etapa: "nome",
    nome: "",
    ramo: RamoAtividade.OUTRO,
    ramo_outro: "",
    email: "",
    plano_id: "",
    plano_ids: [],
    invalidas: 0,
};

type MensagemCadastro = { wa_id: string; message_id: string; texto: string };

/** Resposta à mensagem; `cadastro` nulo encerra o que estava em andamento. */
type Passo = { resposta: string | null; cadastro: Cadastro | null; conta_criada?: boolean };

const montarChave = (waId: string) => `cadastro_whatsapp:${gerarHmac(waId)}`;

const montarChaveMensagem = (messageId: string) => `cadastro_whatsapp:mensagem:${gerarHmac(messageId)}`;

/** Número nacional; `null` quando o WhatsApp não é brasileiro e a conta não pode ser criada com ele. */
const extrairNacional = (waId: string): string | null => {
    return waId.startsWith("55") ? (esquemaWhatsapp.safeParse(waId.slice(2)).data ?? null) : null;
};

export const podeCadastrar = (waId: string): boolean => extrairNacional(waId) !== null;

/** Diz se a mensagem já foi usada no cadastro, para a repetida não virar pedido depois da conta criada. */
export const jaRespondida = async (messageId: string): Promise<boolean> => {
    return (await redis.exists(montarChaveMensagem(messageId))) === 1;
};

const carregar = async (waId: string): Promise<Cadastro | null> => {
    const conteudo = await redis.get(montarChave(waId));

    return conteudo ? (JSON.parse(decifrar(conteudo)) as Cadastro) : null;
};

/** Guarda como o cadastro ficou e marca a mensagem como respondida; some sozinho depois de 3 dias. */
export const concluirMensagem = async ({ wa_id, message_id }: MensagemCadastro, cadastro: Cadastro | null) => {
    const chave = montarChave(wa_id);

    if (cadastro) {
        await redis.set(chave, cifrar(JSON.stringify(cadastro)), "EX", VALIDADE_CADASTRO_SEGUNDOS);
    } else {
        await redis.del(chave);
    }

    await redis.set(montarChaveMensagem(message_id), "1", "EX", VALIDADE_MENSAGEM_SEGUNDOS);
};

const montarPergunta = async (cadastro: Cadastro): Promise<Passo> => {
    if (cadastro.etapa === "plano") {
        const planos = await PlanoUtil.listarPublicos();
        const { dias_teste } = await ConfiguracaoUtil.buscar(db);

        return {
            resposta: TextoUtil.montarPerguntaPlano(planos, dias_teste),
            cadastro: { ...cadastro, plano_ids: planos.map(({ id }) => id) },
        };
    }

    if (cadastro.etapa === "aceite") {
        const { nome, ramo, ramo_outro, email, plano_id } = cadastro;
        const plano = await PlanoUtil.buscar(db, plano_id);

        return {
            resposta: TextoUtil.montarPerguntaAceite({
                nome,
                ramo: ramo === RamoAtividade.OUTRO ? ramo_outro : NOMES_RAMO_ATIVIDADE[ramo],
                email,
                plano: plano.nome,
            }),
            cadastro,
        };
    }

    const perguntas = {
        nome: TextoUtil.PERGUNTA_NOME,
        ramo: TextoUtil.montarPerguntaRamo(),
        ramo_outro: TextoUtil.PERGUNTA_RAMO_OUTRO,
        email: TextoUtil.PERGUNTA_EMAIL,
    };

    return { resposta: perguntas[cadastro.etapa], cadastro };
};

const avancar = (cadastro: Cadastro, mudancas: Partial<Cadastro>): Promise<Passo> => {
    return montarPergunta({ ...cadastro, ...mudancas, invalidas: 0 });
};

/** Repete a pergunta com o motivo; na quinta vez seguida manda para o formulário e depois se cala. */
const recusar = async (cadastro: Cadastro, motivo: string): Promise<Passo> => {
    const invalidas = cadastro.invalidas + 1;

    if (invalidas >= MAXIMO_INVALIDAS) {
        return {
            resposta: invalidas === MAXIMO_INVALIDAS ? TextoUtil.PEDIR_FORMULARIO : null,
            cadastro: { ...cadastro, invalidas },
        };
    }

    const pergunta = await montarPergunta({ ...cadastro, invalidas });

    return { ...pergunta, resposta: `${motivo}\n\n${pergunta.resposta}` };
};

const responderNome = (cadastro: Cadastro, texto: string) => {
    const { data: nome, error } = esquemaDadosCadastro.shape.nome.safeParse(texto.replace(/\s+/g, " "));

    return error ? recusar(cadastro, error.issues[0]!.message) : avancar(cadastro, { nome, etapa: "ramo" });
};

/** Aceita o número, o nome da lista ou um ramo escrito pela pessoa. */
const responderRamo = (cadastro: Cadastro, texto: string) => {
    const limpo = ComandoUtil.limpar(texto);
    const ramos = Object.entries(NOMES_RAMO_ATIVIDADE) as [RamoAtividade, string][];
    const escolhido = /^\d+$/.test(limpo)
        ? ramos[Number(limpo) - 1]
        : ramos.find(([chave, nome]) => limpo === chave || limpo === ComandoUtil.limpar(nome));

    if (escolhido) {
        const [ramo] = escolhido;

        return avancar(cadastro, {
            ramo,
            ramo_outro: "",
            etapa: ramo === RamoAtividade.OUTRO ? "ramo_outro" : "email",
        });
    }

    return /^\d+$/.test(limpo)
        ? recusar(cadastro, "Esse número não está na lista.")
        : responderRamoOutro(cadastro, texto);
};

const responderRamoOutro = (cadastro: Cadastro, texto: string) => {
    const ramoOutro = texto.replace(/\s+/g, " ").trim();

    return ramoOutro.length > TAMANHO_MAXIMO_RAMO_OUTRO
        ? recusar(cadastro, `Use até ${TAMANHO_MAXIMO_RAMO_OUTRO} caracteres no ramo.`)
        : avancar(cadastro, { ramo: RamoAtividade.OUTRO, ramo_outro: ramoOutro, etapa: "email" });
};

const responderEmail = async (cadastro: Cadastro, texto: string, whatsapp: string) => {
    const trecho = /[^\s<>,;:]+@[^\s<>,;:]+/.exec(texto)?.[0].replace(/\.+$/, "");
    const { data, error } = esquemaDadosCadastro.shape.email.safeParse(trecho ?? "");

    if (error) {
        return recusar(cadastro, error.issues[0]!.message);
    }

    const email = data.toLowerCase();

    try {
        await EmpresaUtil.garantirDisponivel({ email, whatsapp });
    } catch (erro) {
        if (erro instanceof ErroApi) {
            return recusar(cadastro, erro.mensagens.join(" "));
        }

        throw erro;
    }

    return avancar(cadastro, { email, etapa: "plano" });
};

const responderPlano = async (cadastro: Cadastro, texto: string) => {
    const limpo = ComandoUtil.limpar(texto);
    const planos = await PlanoUtil.listarPublicos();
    const planoId = /^\d+$/.test(limpo)
        ? cadastro.plano_ids[Number(limpo) - 1]
        : planos.find(({ nome }) => ComandoUtil.limpar(nome) === limpo)?.id;

    return planoId && planos.some(({ id }) => id === planoId)
        ? avancar(cadastro, { plano_id: planoId, etapa: "aceite" })
        : recusar(cadastro, "Não achei esse plano.");
};

/** Cria a conta com senha provisória e a conversa já na configuração inicial. */
const criarConta = async (cadastro: Cadastro, whatsapp: string, messageId: string): Promise<Passo> => {
    const senha = gerarSenhaProvisoria();
    const { nome, ramo, ramo_outro, email, plano_id } = cadastro;
    const dados = esquemaDadosCadastro.parse({
        nome,
        ramo,
        ramo_outro,
        email,
        plano_id,
        whatsapp,
        senha,
        aceite_termos: true,
    });

    await db.transaction(async (transacao) => {
        const { empresa_id } = await EmpresaUtil.cadastrar(
            transacao,
            { ...dados, origem: { utm_source: "whatsapp" } },
            { message_id: messageId },
        );

        await transacao.insert(conversas).values({ empresa_id, configuracao: ConfiguracaoConversaUtil.INICIAL });
    });

    return {
        resposta: TextoUtil.montarContaCriada(email, senha, ConfiguracaoConversaUtil.PERGUNTA_INICIAL),
        cadastro: null,
        conta_criada: true,
    };
};

const responderAceite = async (cadastro: Cadastro, texto: string, whatsapp: string, messageId: string) => {
    const limpo = ComandoUtil.limpar(texto);

    if (CORRECOES.includes(limpo)) {
        return avancar(cadastro, { etapa: "nome" });
    }

    if (!ACEITES.includes(limpo)) {
        return recusar(cadastro, "Preciso do seu aceite para criar a conta.");
    }

    const planos = await PlanoUtil.listarPublicos();

    if (!planos.some(({ id }) => id === cadastro.plano_id)) {
        return recusar({ ...cadastro, etapa: "plano" }, "Esse plano não está mais disponível.");
    }

    try {
        return await criarConta(cadastro, whatsapp, messageId);
    } catch (erro) {
        if (erro instanceof ErroApi) {
            return recusar({ ...cadastro, etapa: "email" }, erro.mensagens.join(" "));
        }

        throw erro;
    }
};

/**
 * Resposta à mensagem de um número sem conta. Não grava o andamento: quem chama envia a resposta e depois usa
 * `concluirMensagem`. Devolve `null` quando não há o que responder.
 */
export const responder = async ({ wa_id, message_id, texto }: MensagemCadastro): Promise<Passo | null> => {
    const whatsapp = extrairNacional(wa_id);
    const [empresa] = await db.select({ id: empresas.id }).from(empresas).where(eq(empresas.wa_id, wa_id));

    // A conta pode ter sido criada por outra mensagem que estava na frente na fila.
    if (!whatsapp || empresa || (await jaRespondida(message_id))) {
        return null;
    }

    const cadastro = await carregar(wa_id);

    if (!cadastro) {
        return { resposta: TextoUtil.BOAS_VINDAS, cadastro: CADASTRO_VAZIO };
    }

    if (ComandoUtil.identificar(texto) === "cancelar") {
        return { resposta: TextoUtil.DESISTIU, cadastro: null };
    }

    if (!texto.trim()) {
        return recusar(cadastro, TextoUtil.SO_TEXTO);
    }

    switch (cadastro.etapa) {
        case "nome":
            return responderNome(cadastro, texto);
        case "ramo":
            return responderRamo(cadastro, texto);
        case "ramo_outro":
            return responderRamoOutro(cadastro, texto);
        case "email":
            return responderEmail(cadastro, texto, whatsapp);
        case "plano":
            return responderPlano(cadastro, texto);
        case "aceite":
            return responderAceite(cadastro, texto, whatsapp, message_id);
    }
};
