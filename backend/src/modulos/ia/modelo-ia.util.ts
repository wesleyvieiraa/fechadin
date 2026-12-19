import { type DadosModeloIa, type ModeloIa, NOMES_TAREFA_IA, type TarefaIa } from "@fechadin/shared";
import { and, asc, eq, ne } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { iaModelos, iaTarefas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";

type ModeloCadastrado = typeof iaModelos.$inferSelect;

/** Ids da cadeia da tarefa, na ordem em que são tentados. */
export const listarCadeia = (tarefa: typeof iaTarefas.$inferSelect): string[] => {
    return [tarefa.modelo_primario_id, tarefa.modelo_fallback_1_id, tarefa.modelo_fallback_2_id].filter(
        (modeloId) => modeloId !== null,
    );
};

const mapearTarefasPorModelo = async (transacao: Db | Transacao) => {
    const tarefas = await transacao.select().from(iaTarefas);
    const tarefasPorModelo = new Map<string, TarefaIa[]>();

    for (const tarefa of tarefas) {
        for (const modeloId of listarCadeia(tarefa)) {
            tarefasPorModelo.set(modeloId, [...(tarefasPorModelo.get(modeloId) ?? []), tarefa.tarefa]);
        }
    }

    return { tarefas, tarefasPorModelo };
};

const montar = (modelo: ModeloCadastrado, tarefas: TarefaIa[]): ModeloIa => ({
    id: modelo.id,
    provedor: modelo.provedor,
    modelo: modelo.modelo,
    ativo: modelo.ativo,
    precos: modelo.precos,
    tarefas,
    atualizado_em: modelo.atualizado_em.toISOString(),
});

/** Todos os modelos, por provedor e id, com as tarefas que usam cada um. */
export const listar = async (transacao: Db | Transacao): Promise<ModeloIa[]> => {
    const [modelos, { tarefasPorModelo }] = await Promise.all([
        transacao.select().from(iaModelos).orderBy(asc(iaModelos.provedor), asc(iaModelos.modelo)),
        mapearTarefasPorModelo(transacao),
    ]);

    return modelos.map((modelo) => montar(modelo, tarefasPorModelo.get(modelo.id) ?? []));
};

/** Lança `ErroApi` 404 quando o modelo não existe. */
export const buscar = async (transacao: Db | Transacao, modeloId: string): Promise<ModeloIa> => {
    const [[modelo], { tarefasPorModelo }] = await Promise.all([
        transacao.select().from(iaModelos).where(eq(iaModelos.id, modeloId)),
        mapearTarefasPorModelo(transacao),
    ]);

    if (!modelo) {
        throw new ErroApi(404, "Modelo não encontrado.");
    }

    return montar(modelo, tarefasPorModelo.get(modelo.id) ?? []);
};

const garantirModeloLivre = async (transacao: Transacao, dados: DadosModeloIa, modeloId?: string) => {
    const [existente] = await transacao
        .select({ id: iaModelos.id })
        .from(iaModelos)
        .where(
            and(
                eq(iaModelos.provedor, dados.provedor),
                eq(iaModelos.modelo, dados.modelo),
                modeloId ? ne(iaModelos.id, modeloId) : undefined,
            ),
        );

    if (existente) {
        throw new ErroApi(422, "Esse modelo já está cadastrado para o provedor.");
    }
};

/** Dados do modelo gravados na auditoria. */
export const resumir = ({ provedor, modelo, ativo, precos }: ModeloIa) => ({ provedor, modelo, ativo, precos });

export const criar = async (transacao: Transacao, dados: DadosModeloIa) => {
    await garantirModeloLivre(transacao, dados);

    const [modelo] = await transacao.insert(iaModelos).values(dados).returning({ id: iaModelos.id });

    return buscar(transacao, modelo!.id);
};

/**
 * Lança `ErroApi` 422 quando trocar o provedor de um modelo em uso ou quando desativar o modelo deixaria alguma
 * tarefa sem nenhum modelo ativo.
 */
const garantirTarefasAtendidas = async (transacao: Transacao, antes: ModeloIa, dados: DadosModeloIa) => {
    if (antes.tarefas.length === 0) {
        return;
    }

    if (antes.provedor !== dados.provedor) {
        throw new ErroApi(422, "O modelo está em uso. Tire-o das tarefas antes de trocar o provedor.");
    }

    if (dados.ativo || !antes.ativo) {
        return;
    }

    const [{ tarefas }, ativos] = await Promise.all([
        mapearTarefasPorModelo(transacao),
        transacao.select({ id: iaModelos.id }).from(iaModelos).where(eq(iaModelos.ativo, true)),
    ]);
    const idsAtivos = new Set(ativos.map(({ id }) => id).filter((modeloId) => modeloId !== antes.id));
    const desatendida = tarefas.find((tarefa) => !listarCadeia(tarefa).some((modeloId) => idsAtivos.has(modeloId)));

    if (desatendida) {
        throw new ErroApi(
            422,
            `Sem este modelo, a tarefa "${NOMES_TAREFA_IA[desatendida.tarefa]}" fica sem nenhum modelo ativo. Ajuste a cadeia dela antes de desativar.`,
        );
    }
};

export const editar = async (transacao: Transacao, modeloId: string, dados: DadosModeloIa) => {
    await transacao.select({ id: iaModelos.id }).from(iaModelos).where(eq(iaModelos.id, modeloId)).for("update");

    const antes = await buscar(transacao, modeloId);

    await garantirModeloLivre(transacao, dados, modeloId);
    await garantirTarefasAtendidas(transacao, antes, dados);
    await transacao.update(iaModelos).set(dados).where(eq(iaModelos.id, modeloId));

    return { antes, depois: await buscar(transacao, modeloId) };
};
