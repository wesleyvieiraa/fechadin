import {
    esquemaCondicoesEmpresa,
    esquemaContatoEmpresa,
    esquemaCorrecaoTexto,
    esquemaMarcaEmpresa,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { limitarTentativas } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as UsuarioUtil from "../autenticacao/usuario.util";
import * as CorrecaoTextoUtil from "./correcao-texto.util";
import * as DadosEmpresaUtil from "./dados-empresa.util";
import { esquemaArquivoLogo } from "./empresas.schemas";

const JANELA_LOGO_SEGUNDOS = 15 * 60;
const MAXIMO_ENVIOS_LOGO = 30;

const JANELA_CORRECAO_SEGUNDOS = 15 * 60;
const MAXIMO_CORRECOES = 40;

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await DadosEmpresaUtil.buscar(request.usuario.empresa_id));
};

export const updateMarca = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaMarcaEmpresa, request.body);
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => DadosEmpresaUtil.salvarMarca(transacao, empresa_id, dados));

    return reply.send(await DadosEmpresaUtil.buscar(empresa_id));
};

export const updateContato = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaContatoEmpresa, request.body);
    const { empresa_id } = request.usuario;

    await DadosEmpresaUtil.salvarContato(empresa_id, dados);

    return reply.send(await DadosEmpresaUtil.buscar(empresa_id));
};

export const updateCondicoes = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaCondicoesEmpresa, request.body);
    const { empresa_id } = request.usuario;

    await DadosEmpresaUtil.salvarCondicoes(empresa_id, dados);

    return reply.send(await DadosEmpresaUtil.buscar(empresa_id));
};

/** Só devolve o texto revisado: quem grava é `updateCondicoes`. */
export const corrigirTexto = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaCorrecaoTexto, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`correcao_texto:empresa:${empresa_id}`, MAXIMO_CORRECOES, JANELA_CORRECAO_SEGUNDOS);

    return reply.send(await CorrecaoTextoUtil.corrigir(empresa_id, dados));
};

export const enviarLogo = async (request: FastifyRequest, reply: FastifyReply) => {
    const arquivo = validarRequest(esquemaArquivoLogo, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`logo:empresa:${empresa_id}`, MAXIMO_ENVIOS_LOGO, JANELA_LOGO_SEGUNDOS);

    return reply.send(await DadosEmpresaUtil.trocarLogo(empresa_id, arquivo));
};

export const destroyLogo = async (request: FastifyRequest, reply: FastifyReply) => {
    await DadosEmpresaUtil.removerLogo(request.usuario.empresa_id);

    return reply.status(204).send();
};

export const encerrarAssistente = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id, empresa_id } = request.usuario;

    await DadosEmpresaUtil.encerrarAssistente(empresa_id);

    return reply.send(await UsuarioUtil.buscarLogado(id));
};
