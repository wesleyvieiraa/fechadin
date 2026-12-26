import { CanalCodigo, montarWaId } from "@fechadin/shared";

import { ErroApi } from "../../utils/erros";
import { enfileirarCodigoEmail, enfileirarCodigoWhatsapp } from "../codigo-verificacao/codigo-verificacao.jobs";
import * as CodigoVerificacaoUtil from "../codigo-verificacao/codigo-verificacao.util";
import * as UsuarioUtil from "./usuario.util";

type Finalidade = CodigoVerificacaoUtil.FinalidadeCodigo;

/** Para onde o código vai: `wa_id` no WhatsApp, e-mail em minúsculas no e-mail. */
export type DestinoCodigo = { canal: CanalCodigo; endereco: string };

type DadosDestino = { canal: "whatsapp"; whatsapp: string } | { canal: "email"; email: string };

export const montarDestino = (dados: DadosDestino): DestinoCodigo => {
    return dados.canal === CanalCodigo.EMAIL
        ? { canal: dados.canal, endereco: dados.email.toLowerCase() }
        : { canal: dados.canal, endereco: montarWaId(dados.whatsapp) };
};

const CANAIS = {
    [CanalCodigo.WHATSAPP]: { buscar: UsuarioUtil.buscarDonoPorWhatsapp, enfileirar: enfileirarCodigoWhatsapp },
    [CanalCodigo.EMAIL]: { buscar: UsuarioUtil.buscarPorEmail, enfileirar: enfileirarCodigoEmail },
};

/** Envia o código só quando o destino tem conta; a resposta e a espera são iguais nos dois casos. */
export const enviarCodigo = async (finalidade: Finalidade, { canal, endereco }: DestinoCodigo, ip: string) => {
    await CodigoVerificacaoUtil.limitarPedidosIp(ip);

    const espera = await CodigoVerificacaoUtil.reservarEnvio(finalidade, endereco);

    if (await CANAIS[canal].buscar(endereco)) {
        await CANAIS[canal].enfileirar(endereco, await CodigoVerificacaoUtil.emitir(finalidade, endereco));
    }

    return espera;
};

/** Consome o código e devolve o usuário do destino; lança 422 com código inválido. */
export const autenticar = async (finalidade: Finalidade, { canal, endereco }: DestinoCodigo, codigo: string) => {
    await CodigoVerificacaoUtil.consumir(finalidade, endereco, codigo);

    const usuario = await CANAIS[canal].buscar(endereco);

    if (!usuario) {
        throw new ErroApi(422, "Conta não encontrada.");
    }

    return usuario;
};
