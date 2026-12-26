import { AcaoAuditoria, EntidadeAuditoria, type ListaAuditorias, TarefaIa } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { auditorias, empresas } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const FILTROS = { busca: "", page: 1, rows: 15, direcao: "desc", area: "todas", ordenar_por: "criado_em" };

let app: FastifyInstance;
let cabecalhos: Record<string, string>;
let administradorId: string;
let empresaId: string;
let planoId: string;

const listar = async (filtros: object = {}, headers = cabecalhos) => {
    return app.inject({
        method: "POST",
        url: "/admin/auditorias/list",
        headers,
        payload: { ...FILTROS, ...filtros },
    });
};

const registrar = (registro: Partial<typeof auditorias.$inferInsert>, minutosAtras: number) => {
    return db.insert(auditorias).values({
        administrador_id: administradorId,
        acao: AcaoAuditoria.EDITAR,
        entidade: EntidadeAuditoria.CONFIGURACOES,
        ip: "203.0.113.9",
        criado_em: new Date(Date.now() - minutosAtras * 60_000),
        ...registro,
    });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [, essencial] = await PlanoUtil.listarPublicos();

    planoId = essencial!.id;
    await cadastrarEmpresa({ plano_id: planoId, nome: "Ana Reformas" });
    empresaId = (await db.select({ id: empresas.id }).from(empresas))[0]!.id;

    const sessao = await criarSessaoAdmin();

    cabecalhos = sessao.cabecalhos;
    administradorId = sessao.administrador_id;

    await registrar({ acao: AcaoAuditoria.BLOQUEAR, entidade: EntidadeAuditoria.EMPRESAS, entidade_id: empresaId }, 1);
    await registrar({ acao: AcaoAuditoria.EDITAR, entidade: EntidadeAuditoria.PLANOS, entidade_id: planoId }, 2);
    await registrar(
        {
            acao: AcaoAuditoria.EDITAR,
            entidade: EntidadeAuditoria.IA_TAREFAS,
            antes: { tarefa: TarefaIa.TRANSCRICAO, maximo_tokens: 0 },
            depois: { tarefa: TarefaIa.TRANSCRICAO, maximo_tokens: 0 },
        },
        3,
    );
    await registrar(
        {
            acao: AcaoAuditoria.EXCLUIR,
            entidade: EntidadeAuditoria.ADMINISTRADORES,
            entidade_id: crypto.randomUUID(),
            antes: { nome: "Bruno Excluído" },
        },
        4,
    );
});

afterAll(() => app.close());

describe("auditoria do admin", () => {
    it("lista da mais recente para a mais antiga, com o nome do registro afetado", async () => {
        const resposta = await listar();
        const lista: ListaAuditorias = resposta.json();

        expect(resposta.statusCode).toBe(200);
        expect(lista.total).toBe(4);
        expect(lista.data.map(({ acao, alvo_nome }) => [acao, alvo_nome])).toEqual([
            ["bloquear", "Ana Reformas"],
            ["editar", "Essencial"],
            ["editar", "Transcrição de áudio"],
            ["excluir", "Bruno Excluído"],
        ]);
        expect(lista.data[0]).toMatchObject({
            empresa_id: empresaId,
            administrador_id: administradorId,
            administrador_nome: "Administrador de teste",
            ip: "203.0.113.9",
        });
    });

    it("filtra por área, conta cada uma e busca pelo registro afetado", async () => {
        await registrar(
            { acao: AcaoAuditoria.REPROCESSAR, entidade: EntidadeAuditoria.JOBS, depois: { nome: "pdf" } },
            5,
        );

        const clientes: ListaAuditorias = (await listar({ area: "clientes" })).json();

        expect(clientes.data.map(({ entidade }) => entidade)).toEqual([EntidadeAuditoria.EMPRESAS]);
        expect(clientes.contagens).toEqual({
            todas: 5,
            clientes: 1,
            planos: 1,
            cupons: 0,
            blog: 0,
            ia: 1,
            configuracoes: 0,
            acessos: 1,
            sistema: 1,
            privacidade: 0,
        });

        const sistema: ListaAuditorias = (await listar({ area: "sistema" })).json();

        expect(sistema.data.map(({ entidade, alvo_nome }) => [entidade, alvo_nome])).toEqual([
            [EntidadeAuditoria.JOBS, "pdf"],
        ]);

        const busca: ListaAuditorias = (await listar({ busca: "transcricao" })).json();

        expect(busca.data.map(({ entidade }) => entidade)).toEqual([EntidadeAuditoria.IA_TAREFAS]);
    });

    it("exige a permissão da auditoria", async () => {
        const suporte = (await criarSessaoAdmin("Suporte")).cabecalhos;
        const liberado = (await criarSessaoAdmin("Suporte", { "auditoria.visualizar": true })).cabecalhos;

        expect((await listar({}, suporte)).statusCode).toBe(403);
        expect((await listar({}, liberado)).statusCode).toBe(200);
    });

    it("recusa filtro inválido", async () => {
        expect((await listar({ area: "financeiro" })).statusCode).toBe(422);
    });
});
