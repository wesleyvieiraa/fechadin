import type { Job } from "bullmq";

import { filaEntrada, filaSaida } from "../../filas/filas";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { cifrar, decifrar, gerarHmac } from "../../utils/seguranca";
import * as ConversaUtil from "../conversas/conversa.util";
import { interromperSeDefinitivo } from "../conversas/mensagens.jobs";
import * as CadastroWhatsappUtil from "./cadastro-whatsapp.util";

export const JOB_CONTINUAR_CADASTRO = "cadastro.continuar";
export const JOB_RESPONDER_CADASTRO = "whatsapp.responder_cadastro";

const ESPERA_MS = 1000;
const MAXIMO_ESPERAS = 30;

/** O texto vai cifrado porque os dados do job ficam legíveis no Redis. */
type DadosContinuarCadastro = { wa_id: string; message_id: string; texto_cifrado: string; esperas: number };
type DadosResponderCadastro = { wa_id: string; texto_cifrado: string };

const enfileirar = async (dados: DadosContinuarCadastro, atrasoMs = 0) => {
    await filaEntrada.add(JOB_CONTINUAR_CADASTRO, dados, {
        delay: atrasoMs,
        jobId: `${JOB_CONTINUAR_CADASTRO}-${gerarHmac(dados.message_id)}-${dados.esperas}`,
    });
};

export const enfileirarContinuarCadastro = (waId: string, messageId: string, texto: string) => {
    return enfileirar({ wa_id: waId, message_id: messageId, texto_cifrado: cifrar(texto), esperas: 0 });
};

/** Responde uma mensagem por vez de cada número; enquanto outra está sendo respondida, volta para a fila. */
export const processarContinuarCadastro = async ({ data }: Job<DadosContinuarCadastro>) => {
    const { wa_id, message_id, texto_cifrado, esperas } = data;
    const mensagem = { wa_id, message_id, texto: decifrar(texto_cifrado) };

    const feito = await ConversaUtil.comExclusividade(`cadastro:${gerarHmac(wa_id)}`, async () => {
        const passo = await CadastroWhatsappUtil.responder(mensagem);

        if (!passo) {
            return;
        }

        if (passo.resposta) {
            const dados: DadosResponderCadastro = { wa_id, texto_cifrado: cifrar(passo.resposta) };

            await filaSaida.add(JOB_RESPONDER_CADASTRO, dados, {
                jobId: `${JOB_RESPONDER_CADASTRO}-${gerarHmac(message_id)}`,
            });
        }

        await CadastroWhatsappUtil.concluirMensagem(mensagem, passo.cadastro);

        if (passo.conta_criada) {
            TempoRealUtil.emitirParaAdmin("painel.atualizado");
        }
    });

    if (!feito && esperas < MAXIMO_ESPERAS) {
        await enfileirar({ ...data, esperas: esperas + 1 }, ESPERA_MS);
    }
};

export const processarResponderCadastro = async ({ data }: Job<DadosResponderCadastro>) => {
    await canalMensagem
        .enviarTexto({ wa_id: data.wa_id, texto: decifrar(data.texto_cifrado) })
        .catch(interromperSeDefinitivo);
};
