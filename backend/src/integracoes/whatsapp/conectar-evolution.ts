import { writeFile } from "node:fs/promises";

import { env } from "../../config/env";

/** Chave geral do Evolution Go do `infra/docker-compose.dev.yml`, que só aceita conexão da própria máquina. */
const CHAVE_GERAL = "fechadin-local";
const NOME_INSTANCIA = "fechadin";
const ARQUIVO_QR = "evolution-qr.png";
const MAXIMO_ESPERAS = 60;
const ESPERA_MS = 3000;

const escrever = (texto: string) => process.stdout.write(`${texto}\n`);

const chamar = async (metodo: "GET" | "POST", caminho: string, chave: string, corpo?: object) => {
    const resposta = await fetch(new URL(caminho, env.EVOLUTION_URL), {
        method: metodo,
        headers: { apikey: chave, "content-type": "application/json" },
        body: corpo && JSON.stringify(corpo),
    });
    const dados = (await resposta.json().catch(() => ({}))) as { data?: Record<string, unknown>; error?: string };

    if (resposta.status === 503) {
        throw new Error(`Ative a licença do Evolution Go em ${new URL("/manager/login", env.EVOLUTION_URL).href}.`);
    }

    return { aceito: resposta.ok, dados: dados.data ?? {}, erro: dados.error ?? `status ${resposta.status}` };
};

const buscarSituacao = async () => {
    const { dados } = await chamar("GET", "/instance/status", env.EVOLUTION_TOKEN);

    return { conectado: dados.Connected === true, logado: dados.LoggedIn === true };
};

/** Cria a instância quando falta, aponta o webhook dela para a API e mostra o QR code até o celular ler. */
const conectar = async () => {
    if (!env.EVOLUTION_URL || !env.EVOLUTION_TOKEN) {
        throw new Error("Preencha EVOLUTION_URL e EVOLUTION_TOKEN no backend/.env.");
    }

    const existente = await chamar("GET", "/instance/status", env.EVOLUTION_TOKEN);

    if (!existente.aceito) {
        const criada = await chamar("POST", "/instance/create", CHAVE_GERAL, {
            name: NOME_INSTANCIA,
            token: env.EVOLUTION_TOKEN,
        });

        if (!criada.aceito) {
            throw new Error(`Não consegui criar a instância: ${criada.erro}.`);
        }
    }

    const conexao = await chamar("POST", "/instance/connect", env.EVOLUTION_TOKEN, {
        webhookUrl: `http://host.docker.internal:${env.API_PORT}/webhooks/whatsapp`,
        subscribe: ["MESSAGE"],
        immediate: true,
    });

    if (!conexao.aceito) {
        throw new Error(`Não consegui conectar a instância: ${conexao.erro}.`);
    }

    let qrAnterior = "";

    for (let i = 0; i < MAXIMO_ESPERAS; i++) {
        if ((await buscarSituacao()).logado) {
            return escrever("Número conectado. Agora use WHATSAPP_PROVEDOR=evolution e reinicie a API e o worker.");
        }

        const { dados } = await chamar("GET", "/instance/qr", env.EVOLUTION_TOKEN);
        const qr = String(dados.Qrcode ?? dados.qrcode ?? "");

        if (qr && qr !== qrAnterior) {
            qrAnterior = qr;
            await writeFile(ARQUIVO_QR, Buffer.from(qr.replace(/^data:image\/png;base64,/, ""), "base64"));
            escrever(
                `Leia o QR code de backend/${ARQUIVO_QR} em Aparelhos conectados, no WhatsApp do número do sistema.`,
            );
        }

        await new Promise((resolver) => setTimeout(resolver, ESPERA_MS));
    }

    throw new Error("O QR code não foi lido a tempo. Rode de novo.");
};

await conectar().catch((erro: Error) => {
    escrever(erro.message);
    process.exitCode = 1;
});
