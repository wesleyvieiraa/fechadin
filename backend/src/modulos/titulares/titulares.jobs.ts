import type { Job } from "bullmq";

import { filaSaida } from "../../filas/filas";
import { provedorEmail } from "../../integracoes/email/email.fabrica";
import * as EmailTextos from "../../integracoes/email/email.textos";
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

    await provedorEmail.enviar({
        para: pedido.dono_email,
        ...EmailTextos.montarPedidoTitular(pedido),
    });
};
