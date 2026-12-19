import {
    esquemaCortesia,
    esquemaCotaExtra,
    esquemaEscolhaPlano,
    esquemaFiltrosEmpresas,
    esquemaFiltrosFaturas,
    esquemaFuncionalidadesEmpresa,
    esquemaPrazoTeste,
    esquemaPrecoPersonalizado,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AssinaturaUtil from "../assinaturas/assinatura.util";
import { enfileirarReenvioCobranca } from "../assinaturas/assinaturas.jobs";
import * as FaturaUtil from "../assinaturas/fatura.util";
import * as GestaoAssinaturaUtil from "../assinaturas/gestao-assinatura.util";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as PlanoUtil from "../planos/plano.util";
import * as EmpresaDetalheUtil from "./empresa-detalhe.util";
import * as EmpresaUtil from "./empresa.util";
import { esquemaParametrosEmpresa, esquemaParametrosFatura } from "./empresas.schemas";
import * as GestaoEmpresaUtil from "./gestao-empresa.util";

const MAXIMO_REENVIOS = 3;
const JANELA_REENVIO_SEGUNDOS = 60 * 60;

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosEmpresas, request.body);

    return reply.send(await EmpresaUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);

    return reply.send(await EmpresaDetalheUtil.buscar(empresa_id, request.administrador.permissoes));
};

export const listarPlanos = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PlanoUtil.listarPublicos());
};

export const listarFaturas = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const filtros = validarRequest(esquemaFiltrosFaturas, request.body);

    return reply.send(await FaturaUtil.listar(empresa_id, filtros));
};

export const alterarPrazoTeste = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaPrazoTeste, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "alterar_prazo_teste",
        mudar: (transacao, empresaId) => AssinaturaUtil.alterarPrazoTeste(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const trocarPlano = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaEscolhaPlano, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "trocar_plano",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.trocarPlano(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const definirPreco = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaPrecoPersonalizado, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "definir_preco",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.definirPreco(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const concederCortesia = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaCortesia, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "conceder_cortesia",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.concederCortesia(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const encerrarCortesia = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "encerrar_cortesia",
        mudar: GestaoAssinaturaUtil.encerrarCortesia,
    });

    return reply.send(empresa);
};

export const adicionarCota = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaCotaExtra, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "adicionar_cota",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.adicionarCota(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const bloquear = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "bloquear",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.definirBloqueio(transacao, empresaId, true),
    });

    return reply.send(empresa);
};

export const desbloquear = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "desbloquear",
        mudar: (transacao, empresaId) => GestaoAssinaturaUtil.definirBloqueio(transacao, empresaId, false),
    });

    return reply.send(empresa);
};

export const definirFuncionalidades = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaFuncionalidadesEmpresa, request.body);

    const empresa = await GestaoEmpresaUtil.executar(empresa_id, {
        administrador: request.administrador,
        ip: obterIp(request),
        acao: "definir_funcionalidades",
        mudar: (transacao, empresaId) => GestaoEmpresaUtil.definirFuncionalidades(transacao, empresaId, dados),
    });

    return reply.send(empresa);
};

export const reenviarCobranca = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id, fatura_id } = validarRequest(esquemaParametrosFatura, request.params);

    await FaturaUtil.garantirPendente(empresa_id, fatura_id);
    await limitarTentativas(`reenvio_cobranca:${fatura_id}`, MAXIMO_REENVIOS, JANELA_REENVIO_SEGUNDOS);
    await AuditoriaUtil.registrar(db, {
        administrador_id: request.administrador.id,
        acao: "reenviar_cobranca",
        entidade: "faturas",
        entidade_id: fatura_id,
        ip: obterIp(request),
    });
    await enfileirarReenvioCobranca(fatura_id);

    return reply.status(204).send();
};
