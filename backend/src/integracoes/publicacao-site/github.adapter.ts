import { z } from "zod";

import { env } from "../../config/env";
import {
    ErroPublicacaoSite,
    type ExecucaoPublicacao,
    type ProvedorPublicacaoSite,
    type SituacaoExecucao,
} from "./publicacao-site";

const URL_BASE = "https://api.github.com";
const WORKFLOW = "landing.yml";
const BRANCH = "main";
const TEMPO_LIMITE_MS = 10_000;

const esquemaExecucao = z.object({
    id: z.number(),
    status: z.string().nullable(),
    conclusion: z.string().nullable(),
});

const MOTIVOS: Record<number, string> = {
    401: "o token não é válido ou venceu",
    403: "o token não tem a permissão de escrita em Actions",
    404: "o repositório ou o workflow não foi encontrado com este token",
};

const chamar = async (caminho: string, opcoes: RequestInit = {}) => {
    let resposta: Response;

    try {
        resposta = await fetch(`${URL_BASE}/repos/${env.GITHUB_REPOSITORIO}/actions${caminho}`, {
            ...opcoes,
            headers: {
                accept: "application/vnd.github+json",
                authorization: `Bearer ${env.GITHUB_PUBLICACAO_TOKEN}`,
                "user-agent": "fechadin-api",
                "x-github-api-version": "2022-11-28",
            },
            signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
        });
    } catch {
        throw new ErroPublicacaoSite("Não foi possível falar com o GitHub.");
    }

    if (!resposta.ok) {
        const motivo = MOTIVOS[resposta.status] ?? `erro ${resposta.status}`;

        throw new ErroPublicacaoSite(`O GitHub recusou o pedido: ${motivo}.`);
    }

    return resposta;
};

const obterSituacao = ({ status, conclusion }: z.infer<typeof esquemaExecucao>): SituacaoExecucao => {
    if (status !== "completed") {
        return "em_andamento";
    }

    if (conclusion === "success") {
        return "concluida";
    }

    return conclusion === "cancelled" ? "cancelada" : "falhou";
};

const converter = (execucao: z.infer<typeof esquemaExecucao>): ExecucaoPublicacao => ({
    id: String(execucao.id),
    situacao: obterSituacao(execucao),
});

/** Dispara o workflow da landing pela API do GitHub Actions. */
export const provedorGithub: ProvedorPublicacaoSite = {
    configurado: () => Boolean(env.GITHUB_PUBLICACAO_TOKEN && env.GITHUB_REPOSITORIO),

    disparar: async () => {
        const resposta = await chamar(`/workflows/${WORKFLOW}/dispatches`, {
            method: "POST",
            body: JSON.stringify({ ref: BRANCH }),
        });
        const data = new Date(resposta.headers.get("date") ?? "");

        return Number.isNaN(data.getTime()) ? new Date() : data;
    },

    buscarExecucao: async ({ id, desde }) => {
        if (id) {
            return converter(esquemaExecucao.parse(await (await chamar(`/runs/${id}`)).json()));
        }

        const filtros = new URLSearchParams({
            event: "workflow_dispatch",
            branch: BRANCH,
            created: `>=${desde.toISOString().slice(0, 19)}Z`,
            per_page: "20",
        });
        const resposta = await chamar(`/workflows/${WORKFLOW}/runs?${filtros.toString()}`);
        const { workflow_runs } = z.object({ workflow_runs: z.array(esquemaExecucao) }).parse(await resposta.json());
        // A lista vem da mais nova para a mais antiga.
        const primeira = workflow_runs.at(-1);

        return primeira ? converter(primeira) : null;
    },
};
