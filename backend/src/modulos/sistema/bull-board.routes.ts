import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { FastifyAdapter } from "@bull-board/fastify";
import { AcaoAuditoria, EntidadeAuditoria, NOMES_FILA, PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";

import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { FILAS } from "../../filas/filas";
import { autenticarAdmin, exigirPermissao } from "../../utils/autenticacao";
import { type ErroApi, tratarErro } from "../../utils/erros";
import { exigirMesmaOrigem, obterIp } from "../../utils/requisicao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";

export const CAMINHO_BULL_BOARD = "/admin/sistema/bull-board";

const METODOS_LEITURA = ["GET", "HEAD", "OPTIONS"];

type OpcoesPainel = {
    /** Sem botões de ação; as rotas de escrita do Bull Board recusam o pedido. */
    somenteLeitura: boolean;
};

const auditarEscrita = async (request: FastifyRequest, caminho: string) => {
    await AuditoriaUtil.registrar(db, {
        administrador_id: request.administrador.id,
        acao: AcaoAuditoria.GERENCIAR_FILA,
        entidade: EntidadeAuditoria.JOBS,
        depois: { metodo: request.method, caminho: request.url.slice(caminho.length) },
        ip: obterIp(request),
    });
};

const registrarPainel = async (app: FastifyInstance, { somenteLeitura }: OpcoesPainel) => {
    const caminho = `${CAMINHO_BULL_BOARD}/${somenteLeitura ? "leitura" : "completo"}`;
    const adaptador = new FastifyAdapter();
    const permissao = somenteLeitura ? PermissaoAdmin.SISTEMA_VISUALIZAR : PermissaoAdmin.SISTEMA_REPROCESSAR;

    createBullBoard({
        queues: NOMES_FILA.map((fila) => new BullMQAdapter(FILAS[fila], { readOnlyMode: somenteLeitura })),
        serverAdapter: adaptador,
        options: { uiConfig: { boardTitle: "FechaDin" } },
    });
    adaptador.setBasePath(caminho);

    await app.register(
        async (escopo) => {
            // O Bull Board instala o próprio tratador de erros, que devolveria 500: o hook responde direto.
            escopo.addHook("onRequest", async (request, reply) => {
                try {
                    await autenticarAdmin(request);
                    await exigirPermissao(permissao)(request);
                    await exigirMesmaOrigem(request);
                } catch (erro) {
                    return tratarErro(erro as ErroApi, request, reply);
                }
            });
            escopo.addHook("onSend", async (request, reply) => {
                reply.header("Content-Security-Policy", `frame-ancestors ${new URL(env.ADMIN_URL).origin}`);
                reply.header("Cache-Control", "no-store");

                if (request.administrador && !METODOS_LEITURA.includes(request.method) && reply.statusCode < 400) {
                    await auditarEscrita(request, caminho);
                }
            });

            await escopo.register(adaptador.registerPlugin());
        },
        { prefix: caminho },
    );
};

/**
 * Bull Board servido pela API para ser incorporado no admin. Fica fora de `rotasAdmin` porque as telas
 * dele escrevem a partir do endereço da própria API, que o CORS e a checagem de origem do admin recusam.
 * `leitura` exige `sistema.visualizar`; `completo`, `sistema.reprocessar`.
 */
export const rotasBullBoard = async (app: FastifyInstance) => {
    await registrarPainel(app, { somenteLeitura: true });
    await registrarPainel(app, { somenteLeitura: false });
};
