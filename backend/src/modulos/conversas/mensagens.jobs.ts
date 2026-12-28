import { type Job, UnrecoverableError } from "bullmq";

import { filaSaida } from "../../filas/filas";
import { ErroCanal } from "../../integracoes/whatsapp/whatsapp";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import * as ConversaTextoUtil from "./conversa-texto.util";
import * as MensagemUtil from "./mensagem.util";

export const JOB_ENVIAR_MENSAGEM = "whatsapp.enviar";
export const JOB_AVISAR_SEM_ACESSO = "whatsapp.avisar_sem_acesso";

type DadosEnviarMensagem = { mensagem_id: string };
type DadosSemAcesso = { wa_id: string; motivo: ConversaTextoUtil.MotivoSemAcesso };

/** O erro que se repetiria em toda tentativa tira o job da fila na primeira. */
export const interromperSeDefinitivo = (erro: unknown): never => {
    if (erro instanceof ErroCanal && erro.definitivo) {
        throw new UnrecoverableError(erro.message);
    }

    throw erro;
};

export const enfileirarEnvio = async (mensagemId: string) => {
    const dados: DadosEnviarMensagem = { mensagem_id: mensagemId };

    await filaSaida.add(JOB_ENVIAR_MENSAGEM, dados, { jobId: `${JOB_ENVIAR_MENSAGEM}-${mensagemId}` });
};

export const processarEnviarMensagem = async (job: Job<DadosEnviarMensagem>) => {
    const { mensagem_id } = job.data;

    await MensagemUtil.enviar(mensagem_id).catch(interromperSeDefinitivo);

    for (const id of await MensagemUtil.listarOfertasLiberadas(mensagem_id)) {
        await enfileirarEnvio(id);
    }
};

/** Envia o PDF da versão que acabou de ficar pronto, quando ela nasceu na conversa. */
export const enfileirarEnvioDaVersao = async (orcamentoVersaoId: string) => {
    const mensagem = await MensagemUtil.buscarEnvioDaVersao(orcamentoVersaoId);

    if (mensagem) {
        await enfileirarEnvio(mensagem.id);
    }
};

/** Avisa na conversa que o PDF da versão não saiu. */
export const enfileirarFalhaDaVersao = async (orcamentoVersaoId: string) => {
    const mensagem = await MensagemUtil.buscarEnvioDaVersao(orcamentoVersaoId);

    if (mensagem) {
        await MensagemUtil.trocarPorAvisoDeFalha(mensagem.id);
        await enfileirarEnvio(mensagem.id);
    }
};

export const enfileirarSemAcesso = async (dados: DadosSemAcesso) => {
    await filaSaida.add(JOB_AVISAR_SEM_ACESSO, dados);
};

export const processarAvisarSemAcesso = async ({ data }: Job<DadosSemAcesso>) => {
    await canalMensagem
        .enviarTexto({ wa_id: data.wa_id, texto: ConversaTextoUtil.SEM_ACESSO[data.motivo] })
        .catch(interromperSeDefinitivo);
};
