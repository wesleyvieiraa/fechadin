import type { AddressInfo } from "node:net";

import { CAMINHO_TEMPO_REAL } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";
import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

import { criarApp } from "../app";
import { env } from "../config/env";
import { semearFuncionalidades, semearPlanos } from "../db/seeds/planos.seed";
import * as UsuarioUtil from "../modulos/autenticacao/usuario.util";
import * as PlanoUtil from "../modulos/planos/plano.util";
import { cadastrarEmpresa } from "../utils/testes/cadastrar-empresa";
import { limparDados } from "../utils/testes/limpar-dados";
import { iniciarTempoReal } from "./servidor";
import * as TempoRealUtil from "./tempo-real.util";

const AVISO = { orcamento_id: "orcamento-de-teste", versao: 1 };

let app: FastifyInstance;
let sockets: Socket[] = [];

const conectar = (cookie: string, origem = env.APP_URL) => {
    const { port } = app.server.address() as AddressInfo;
    const socket = io(`http://127.0.0.1:${port}`, {
        path: CAMINHO_TEMPO_REAL,
        forceNew: true,
        reconnection: false,
        extraHeaders: { cookie, origin: origem },
    });

    sockets.push(socket);

    return new Promise<Socket>((resolver, rejeitar) => {
        socket.on("connect", () => resolver(socket));
        socket.on("connect_error", rejeitar);
    });
};

const entrar = async (email: string) => {
    const resposta = await app.inject({
        method: "POST",
        url: "/web/login",
        headers: { origin: env.APP_URL },
        payload: { email, senha: "senha-de-teste" },
    });

    return `fechadin_sessao=${resposta.cookies[0]!.value}`;
};

beforeAll(async () => {
    app = await criarApp();
    iniciarTempoReal(app);
    await app.listen({ host: "127.0.0.1", port: 0 });
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
});

afterEach(() => {
    sockets.forEach((socket) => socket.disconnect());
    sockets = [];
});

afterAll(() => app.close());

it("entrega o aviso só para a empresa dona dele", async () => {
    const [plano] = await PlanoUtil.listarPublicos();
    const usuarioId = await cadastrarEmpresa({ plano_id: plano!.id });

    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    const { empresa_id } = (await UsuarioUtil.buscarLogado(usuarioId))!;
    const socketDona = await conectar(await entrar("joao@empresa.test"));
    const socketOutra = await conectar(await entrar("maria@empresa.test"));
    const avisosOutra: unknown[] = [];

    socketOutra.onAny((...aviso) => avisosOutra.push(aviso));

    const avisoRecebido = new Promise((resolver) => socketDona.on("orcamento.gerado", resolver));

    TempoRealUtil.emitirParaEmpresa(empresa_id, "orcamento.gerado", AVISO);

    expect(await avisoRecebido).toEqual(AVISO);
    expect(avisosOutra).toEqual([]);
});

it("recusa conexão sem sessão ou vinda de outro site", async () => {
    const [plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });

    const cookie = await entrar("joao@empresa.test");

    await expect(conectar("")).rejects.toThrow("Sessão inválida.");
    await expect(conectar("fechadin_sessao=token-inventado")).rejects.toThrow("Sessão inválida.");
    await expect(conectar(cookie, "https://outro-site.test")).rejects.toThrow();
});
