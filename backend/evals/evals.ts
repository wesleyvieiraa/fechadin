import { parseArgs } from "node:util";

import { redis } from "../src/config/redis";
import { clientePostgres } from "../src/db/conexao";
import * as CambioUtil from "../src/modulos/cambio/cambio.util";
import { TAREFAS_AVALIADAS, type TarefaAvaliada } from "./caso.schemas";
import * as ExecucaoUtil from "./execucao.util";
import * as RelatorioUtil from "./relatorio.util";

const AJUDA = `Evals da IA: roda os casos de evals/casos em cada combinação de versão de prompt e modelo.

pnpm --filter @fechadin/backend evals [opções]

  --tarefas     extracao_orcamento,edicao_orcamento,resposta_catalogo,correspondencia_catalogo,importacao_catalogo
                (padrão: todas)
  --versoes     versões do prompt: 1,2 | v3-arquivo | todas
                (padrão: a ativa no banco e a de ia.prompts.ts, se ainda não publicada)
  --modelos     ids de ia_modelos, ex.: claude-haiku-5-5,gpt-6-luna (padrão: a cadeia da tarefa)
  --casos       ids ou ramos dos casos (padrão: todos)
  --repeticoes  quantas vezes rodar cada caso (padrão: 1)
  --paralelo    chamadas ao mesmo tempo (padrão: 4)
`;

const escrever = (texto: string) => process.stdout.write(`${texto}\n`);

const separar = (valor: string | undefined) => (valor ? valor.split(",").map((parte) => parte.trim()) : []);

const lerOpcoes = () => {
    const { values: opcoes } = parseArgs({
        args: process.argv.slice(2).filter((argumento) => argumento !== "--"),
        options: {
            tarefas: { type: "string" },
            versoes: { type: "string" },
            modelos: { type: "string" },
            casos: { type: "string" },
            repeticoes: { type: "string", default: "1" },
            paralelo: { type: "string", default: "4" },
            ajuda: { type: "boolean", default: false },
        },
    });
    const tarefas = separar(opcoes.tarefas);
    const desconhecidas = tarefas.filter((tarefa) => !TAREFAS_AVALIADAS.includes(tarefa as TarefaAvaliada));

    if (desconhecidas.length > 0) {
        throw new Error(`Tarefa sem evals: ${desconhecidas.join(", ")}.`);
    }

    return {
        ajuda: opcoes.ajuda,
        tarefas: (tarefas.length > 0 ? tarefas : [...TAREFAS_AVALIADAS]) as TarefaAvaliada[],
        filtros: { versoes: separar(opcoes.versoes), modelos: separar(opcoes.modelos), casos: separar(opcoes.casos) },
        repeticoes: Math.max(1, Number(opcoes.repeticoes) || 1),
        paralelo: Math.max(1, Number(opcoes.paralelo) || 1),
    };
};

const rodar = async () => {
    const opcoes = lerOpcoes();

    if (opcoes.ajuda) {
        escrever(AJUDA);

        return;
    }

    const inicio = new Date();
    const cambio = await CambioUtil.buscarAtual();
    const execucoes: RelatorioUtil.ResultadoVariante[] = [];

    if (!cambio.cotacao) {
        console.warn("Sem PTAX sincronizada: o custo sai só em US$.");
    }

    for (const tarefa of opcoes.tarefas) {
        const casos = await ExecucaoUtil.carregarCasos(tarefa, opcoes.filtros.casos);
        const variantes = await ExecucaoUtil.montarVariantes(tarefa, opcoes.filtros);

        for (const variante of variantes) {
            const nome = `${tarefa} ${variante.prompt.rotulo} + ${variante.modelo.modelo}`;

            if (variante.sem_chave) {
                console.warn(`${nome}: provedor ${variante.modelo.provedor} sem chave no .env, pulado.`);
                execucoes.push({ variante, resultados: [] });

                continue;
            }

            escrever(`Rodando ${nome}: ${casos.length} casos x ${opcoes.repeticoes}...`);

            const chamadas = casos.flatMap((caso) => {
                return Array.from({ length: opcoes.repeticoes }, () => {
                    return () => ExecucaoUtil.executarCaso(caso, variante, cambio);
                });
            });

            execucoes.push({ variante, resultados: await ExecucaoUtil.executarEmParalelo(chamadas, opcoes.paralelo) });
        }
    }

    escrever(RelatorioUtil.formatar(execucoes));
    escrever(`\nResultado completo em ${await RelatorioUtil.gravar(execucoes, inicio)}`);
};

try {
    await rodar();
} catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);

    process.exitCode = 1;
} finally {
    await clientePostgres.end();
    redis.disconnect();
}
