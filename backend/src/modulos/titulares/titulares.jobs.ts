import { NOMES_TIPO_PEDIDO_TITULAR } from "@fechadin/shared";
import type { Job } from "bullmq";

import { env } from "../../config/env";
import { filaSaida } from "../../filas/filas";
import { provedorEmail } from "../../integracoes/email/email.fabrica";
import { montarCorpo } from "../../integracoes/email/email.layout";
import * as PedidoTitularUtil from "./pedido-titular.util";

export const JOB_ENCAMINHAR_PEDIDO_TITULAR = "email.encaminhar_pedido_titular";

type DadosEncaminharPedido = { pedido_titular_id: string; empresa_id: string };

export const enfileirarEncaminhamento = async (dados: DadosEncaminharPedido) => {
    await filaSaida.add(JOB_ENCAMINHAR_PEDIDO_TITULAR, dados, {
        jobId: `${JOB_ENCAMINHAR_PEDIDO_TITULAR}-${dados.pedido_titular_id}`,
    });
};

export const processarEncaminharPedido = async ({ data }: Job<DadosEncaminharPedido>) => {
    const pedido = await PedidoTitularUtil.buscarEncaminhamento(data.pedido_titular_id);

    if (!pedido) {
        return;
    }

    const paragrafoObservacao = pedido.observacao ? [`Detalhes do pedido: ${pedido.observacao}`] : [];

    await provedorEmail.enviar({
        para: pedido.dono_email,
        assunto: "Pedido de um cliente sobre os dados pessoais dele",
        ...montarCorpo({
            titulo: "Um cliente seu pediu algo sobre os dados dele",
            paragrafos: [
                `Uma pessoa entrou em contato com o FechaDin sobre os dados pessoais que a ${pedido.empresa_nome} guarda dela. Quem decide e responde é a sua empresa, então estamos encaminhando o pedido para você.`,
                `Pedido: ${NOMES_TIPO_PEDIDO_TITULAR[pedido.tipo]}.`,
                `Contato da pessoa: ${pedido.contato}.`,
                ...paragrafoObservacao,
                `Responda direto para a pessoa. Para corrigir ou excluir o cadastro dela, use a tela Clientes da plataforma (${env.APP_URL}).`,
            ],
        }),
    });
};
