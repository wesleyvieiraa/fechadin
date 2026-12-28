import {
    esquemaFiltrosCatalogo,
    esquemaImportacaoCatalogo,
    esquemaItemCatalogo,
    OrigemItemCatalogo,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { limitarTentativas } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as CatalogoItemUtil from "./catalogo-item.util";
import * as CatalogoJobs from "./catalogo.jobs";
import { esquemaArquivoTabela, esquemaParametrosCatalogo } from "./catalogo.schemas";
import * as ImportacaoUtil from "./importacao.util";
import * as LeituraTabelaUtil from "./leitura-tabela.util";

const MAXIMO_LEITURAS = 20;
const JANELA_LEITURAS_SEGUNDOS = 60 * 60;

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosCatalogo, request.body);

    return reply.send(await CatalogoItemUtil.listar(request.usuario.empresa_id, filtros));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaItemCatalogo, request.body);
    const { empresa_id } = request.usuario;

    const itemId = await db.transaction((transacao) =>
        CatalogoItemUtil.criar(transacao, empresa_id, dados, OrigemItemCatalogo.TELA),
    );

    await CatalogoJobs.avisarMudanca(empresa_id);

    return reply.send(await CatalogoItemUtil.buscar(empresa_id, itemId));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { catalogo_item_id } = validarRequest(esquemaParametrosCatalogo, request.params);
    const dados = validarRequest(esquemaItemCatalogo, request.body);
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => CatalogoItemUtil.editar(transacao, empresa_id, catalogo_item_id, dados));
    await CatalogoJobs.avisarMudanca(empresa_id);

    return reply.send(await CatalogoItemUtil.buscar(empresa_id, catalogo_item_id));
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { catalogo_item_id } = validarRequest(esquemaParametrosCatalogo, request.params);
    const { empresa_id } = request.usuario;

    await CatalogoItemUtil.excluir(empresa_id, catalogo_item_id);
    await CatalogoJobs.avisarMudanca(empresa_id);

    return reply.status(204).send();
};

/** Só lê e compara: nada é gravado, nem o arquivo. */
export const lerTabela = async (request: FastifyRequest, reply: FastifyReply) => {
    const arquivo = validarRequest(esquemaArquivoTabela, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`tabela:empresa:${empresa_id}`, MAXIMO_LEITURAS, JANELA_LEITURAS_SEGUNDOS);

    const { colunas_preco, itens } = await LeituraTabelaUtil.ler(empresa_id, arquivo);

    return reply.send({ colunas_preco, itens: await ImportacaoUtil.comparar(empresa_id, itens) });
};

export const importar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { itens } = validarRequest(esquemaImportacaoCatalogo, request.body);
    const { empresa_id } = request.usuario;

    const resultado = await db.transaction((transacao) => ImportacaoUtil.gravar(transacao, empresa_id, itens));

    if (resultado.criados + resultado.atualizados > 0) {
        await CatalogoJobs.avisarMudanca(empresa_id);
    }

    return reply.send(resultado);
};
