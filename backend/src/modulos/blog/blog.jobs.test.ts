import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../../db/conexao";
import {
    blogAcessos,
    blogPosts,
    blogPublicacoes,
    blogSugestoes,
    blogTemas,
    iaUsos,
    notificacoesAdmin,
    termosBusca,
} from "../../db/schema";
import { filaAgendados, filaIa } from "../../filas/filas";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { limparPublicacaoFalsa, publicacaoFalsa } from "../../integracoes/publicacao-site/publicacao-site.falso";
import { buscaFalsa, limparBuscaFalsa } from "../../integracoes/search-console/search-console.falso";
import { configurarIaBlog, publicarPost } from "../../utils/testes/blog";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as BlogJobs from "./blog.jobs";
import * as PublicacaoUtil from "./publicacao.util";

const PRIMEIRA_SEGUNDA = new Date("2027-02-01T11:00:00Z");
const SEGUNDA_SEGUNDA = new Date("2027-02-08T11:00:00Z");

const CONTEUDO_IA = {
    titulo: "Preço de pintura \u2014 como calcular",
    descricao: "Aprenda a calcular o preço de pintura por metro quadrado, com exemplo de conta.",
    resumo: "Conta por metro quadrado, com exemplo de verdade.",
    blocos: [
        {
            tipo: "paragrafo",
            texto: "Veja os **custos** no [guia](/precos/) e no [inventado](/nao-existe/).",
            itens: [],
        },
        { tipo: "subtitulo", texto: "[A conta](/precos/)", itens: [] },
        { tipo: "lista", texto: "", itens: ["Tinta", " ", "Mão de obra"] },
        { tipo: "paragrafo", texto: "  ", itens: [] },
    ],
};

const REDACAO = {
    ...CONTEUDO_IA,
    endereco: "Preço de Pintura",
    natureza: "sensivel",
    afirmacoes: ["Lata a R$ 400", ""],
};

const SEM_CONTEUDO = { titulo: "", descricao: "", resumo: "", blocos: [] };

const REVISAO = {
    tipo: "manter",
    motivo: "Continua certo.",
    trecho: "",
    destino: "",
    conteudo: SEM_CONTEUDO,
    afirmacoes: [],
};

const criarJob = <Dados>(dados: Dados, extra: object = {}) => {
    return { data: dados, timestamp: 1, attemptsMade: 0, opts: { attempts: 3 }, ...extra } as unknown as Job<Dados>;
};

const criarTema = async () => {
    const [tema] = await db
        .insert(blogTemas)
        .values({ titulo: "Quanto cobrar por pintura", palavra_chave: "preço pintura", ramo: "pintura", posicao: 1 })
        .returning();

    return tema!;
};

const listarAvisos = async () => (await db.select().from(notificacoesAdmin)).map(({ titulo }) => titulo);

const vencer = () => db.update(blogPosts).set({ revisar_em: "2026-01-01" });

beforeEach(async () => {
    await limparDados();
    limparIaFalsa();
    limparPublicacaoFalsa();
    limparBuscaFalsa();
    await configurarIaBlog();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("post novo do mês", () => {
    const rodarEm = async (data: Date) => {
        vi.useFakeTimers({ now: data, toFake: ["Date"] });
        await BlogJobs.processarAgendarRascunho();
        vi.useRealTimers();
    };

    it("só na primeira segunda-feira, com o primeiro tema da fila", async () => {
        await criarTema();
        await rodarEm(SEGUNDA_SEGUNDA);
        expect(await filaIa.getWaitingCount()).toBe(0);

        await rodarEm(PRIMEIRA_SEGUNDA);
        expect(await filaIa.getWaitingCount()).toBe(1);
    });

    it("avisa uma vez no mês quando não há tema", async () => {
        await rodarEm(PRIMEIRA_SEGUNDA);
        await rodarEm(PRIMEIRA_SEGUNDA);

        expect(await listarAvisos()).toEqual(["O blog está sem temas"]);
        expect(await filaIa.getWaitingCount()).toBe(0);
    });

    it("lembra do rascunho parado em vez de escrever outro", async () => {
        const tema = await criarTema();

        respostasIa.push(REDACAO);
        await BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }));
        await db.insert(blogTemas).values({ titulo: "Outro tema", posicao: 2 });
        await rodarEm(PRIMEIRA_SEGUNDA);

        expect(await listarAvisos()).toEqual(["Rascunho do blog pronto", "Rascunho do blog esperando revisão"]);
        expect(await filaIa.getWaitingCount()).toBe(0);
    });
});

describe("redação", () => {
    it("cria o rascunho limpo, tira o tema da fila e registra o custo sem empresa", async () => {
        const tema = await criarTema();

        respostasIa.push(REDACAO);
        await BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }));

        const [post] = await db.select().from(blogPosts);

        expect(post).toMatchObject({
            status: "rascunho",
            endereco: "preco-de-pintura",
            natureza: "sensivel",
            intervalo_revisao_meses: 6,
            gerado_por_ia: true,
            afirmacoes: ["Lata a R$ 400"],
            conteudo_publicado: null,
        });
        expect(post!.conteudo).toEqual({
            titulo: "Preço de pintura - como calcular",
            descricao: CONTEUDO_IA.descricao,
            resumo: CONTEUDO_IA.resumo,
            blocos: [
                { tipo: "paragrafo", texto: "Veja os custos no [guia](/precos/) e no inventado." },
                { tipo: "subtitulo", texto: "A conta" },
                { tipo: "lista", itens: ["Tinta", "Mão de obra"] },
            ],
        });

        const [temaUsado] = await db.select().from(blogTemas);
        const [uso] = await db.select().from(iaUsos);

        expect(temaUsado).toMatchObject({ post_id: post!.id, usado_em: expect.any(Date) });
        expect(uso).toMatchObject({ empresa_id: null, tarefa: "redacao_post", status: "sucesso" });
        expect(entradasIa[0]).toContain("Quanto cobrar por pintura");
    });

    it("repetir o job não escreve de novo", async () => {
        const tema = await criarTema();

        respostasIa.push(REDACAO);
        await BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }));
        await BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }));

        expect(await db.select().from(blogPosts)).toHaveLength(1);
        expect(entradasIa).toHaveLength(1);
    });

    it("usa outro endereço quando o da IA já existe", async () => {
        const tema = await criarTema();

        await publicarPost({ endereco: "preco-de-pintura" });
        respostasIa.push(REDACAO);
        await BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }));

        const enderecos = (await db.select().from(blogPosts)).map(({ endereco }) => endereco);

        expect(enderecos).toContain("preco-de-pintura-2");
    });

    it("na falha avisa, mantém o tema e lança o erro", async () => {
        const tema = await criarTema();

        await expect(BlogJobs.processarRedigirPost(criarJob({ tema_id: tema.id }))).rejects.toThrow();
        expect(await listarAvisos()).toEqual(["A IA não conseguiu escrever o post"]);
        expect((await db.select().from(blogTemas))[0]!.usado_em).toBeNull();
    });
});

describe("revisão", () => {
    it("manda até 3 vencidos, os sensíveis primeiro, e espera 60 dias", async () => {
        for (const endereco of ["um", "dois", "tres"]) {
            await publicarPost({ endereco: `post-${endereco}` });
        }

        const sensivel = await publicarPost({ endereco: "sensivel", natureza: "sensivel" });

        await vencer();
        await BlogJobs.processarVerificarRevisoes();
        await BlogJobs.processarVerificarRevisoes();

        const jobs = await filaIa.getWaiting();

        expect(jobs).toHaveLength(3);
        expect(jobs.map(({ data }) => data.post_id)).toContain(sensivel.id);

        await filaIa.drain();
        await db.insert(blogSugestoes).values({ post_id: sensivel.id, tipo: "manter", motivo: "Certo." });
        await BlogJobs.processarVerificarRevisoes();
        expect(await filaIa.getWaitingCount()).toBe(0);

        await db.update(blogSugestoes).set({ criado_em: new Date(Date.now() - 61 * 24 * 60 * 60 * 1000) });
        await BlogJobs.processarVerificarRevisoes();
        // O que tem sugestão esperando fica de fora.
        expect((await filaIa.getWaiting()).map(({ data }) => data.post_id)).not.toContain(sensivel.id);
        expect(await filaIa.getWaitingCount()).toBe(3);
    });

    it("não manda post com prazo em dia", async () => {
        await publicarPost();
        await BlogJobs.processarVerificarRevisoes();

        expect(await filaIa.getWaitingCount()).toBe(0);
    });

    it("grava a sugestão, confere o trecho e não repete", async () => {
        const post = await publicarPost();

        respostasIa.push({ ...REVISAO, trecho: "Frase que não está no texto" });
        await BlogJobs.processarRevisarPost(criarJob({ post_id: post.id }));
        await BlogJobs.processarRevisarPost(criarJob({ post_id: post.id }));

        const sugestoes = await db.select().from(blogSugestoes);

        expect(sugestoes).toHaveLength(1);
        expect(sugestoes[0]).toMatchObject({ tipo: "manter", trecho: "", conteudo: null });
        expect(await listarAvisos()).toEqual(["Sugestão para um post do blog"]);
    });

    it("troca por conferir o texto incompleto e o destino de junção inválido", async () => {
        const post = await publicarPost();
        const outro = await publicarPost({ endereco: "outro-post" });

        respostasIa.push(
            { ...REVISAO, tipo: "atualizar" },
            { ...REVISAO, tipo: "juntar", destino: "/precos/", conteudo: CONTEUDO_IA },
        );
        await BlogJobs.processarRevisarPost(criarJob({ post_id: post.id }));
        await BlogJobs.processarRevisarPost(criarJob({ post_id: outro.id }));

        const tipos = (await db.select().from(blogSugestoes)).map(({ tipo }) => tipo);

        expect(tipos).toEqual(["conferir", "conferir"]);
    });

    it("guarda o destino certo de juntar e o de arquivar", async () => {
        const post = await publicarPost({ endereco: "repetido" });
        const outro = await publicarPost({ endereco: "melhor" });

        respostasIa.push(
            { ...REVISAO, tipo: "juntar", destino: "/blog/melhor/", conteudo: CONTEUDO_IA },
            { ...REVISAO, tipo: "arquivar", destino: "/" },
        );
        await BlogJobs.processarRevisarPost(criarJob({ post_id: post.id }));
        await BlogJobs.processarRevisarPost(criarJob({ post_id: outro.id }));

        const [juntar] = await db.select().from(blogSugestoes).where(eq(blogSugestoes.post_id, post.id));
        const [arquivar] = await db.select().from(blogSugestoes).where(eq(blogSugestoes.post_id, outro.id));

        expect(juntar).toMatchObject({ tipo: "juntar", destino_id: outro.id });
        expect(juntar!.conteudo?.titulo).toBe("Preço de pintura - como calcular");
        expect(arquivar).toMatchObject({ tipo: "arquivar", redirecionar_para: null });
    });
});

describe("Search Console", () => {
    const ACESSO = { dia: "2026-12-20", cliques: 2, impressoes: 10, posicao: 4 };

    it("soma as variações do endereço, regrava o dia e troca os termos", async () => {
        const post = await publicarPost({ endereco: "pintura" });

        buscaFalsa.paginas = [
            { ...ACESSO, caminho: "/blog/pintura/" },
            { ...ACESSO, caminho: "/blog/pintura", impressoes: 30, posicao: 8 },
            { ...ACESSO, caminho: "/blog/outro/" },
        ];
        buscaFalsa.termos = [{ termo: "preço pintura", cliques: 1, impressoes: 9, posicao: 7.25 }];
        await BlogJobs.processarSincronizarBuscas();

        expect(await db.select().from(blogAcessos)).toMatchObject([
            { post_id: post.id, cliques: 4, impressoes: 40, posicao: 7 },
        ]);

        buscaFalsa.paginas = [{ ...ACESSO, caminho: "/blog/pintura/", cliques: 5 }];
        buscaFalsa.termos = [{ termo: "orçamento pintura", cliques: 0, impressoes: 3, posicao: 12 }];
        await BlogJobs.processarSincronizarBuscas();

        expect(await db.select().from(blogAcessos)).toMatchObject([{ cliques: 5, impressoes: 10, posicao: 4 }]);
        expect((await db.select().from(termosBusca)).map(({ termo }) => termo)).toEqual(["orçamento pintura"]);

        const [primeira, segunda] = buscaFalsa.periodos;

        // A primeira leitura busca 90 dias; as seguintes, só os que o Google ainda ajusta.
        expect(primeira!.inicio < segunda!.inicio).toBe(true);
    });

    it("sem configuração não consulta nada", async () => {
        buscaFalsa.configurado = false;
        await BlogJobs.processarSincronizarBuscas();

        expect(buscaFalsa.periodos).toEqual([]);
    });

    it("manda os acessos para a revisão só quando configurado", async () => {
        const post = await publicarPost();

        buscaFalsa.configurado = false;
        respostasIa.push(REVISAO);
        await BlogJobs.processarRevisarPost(criarJob({ post_id: post.id }));

        expect(entradasIa[0]).toContain("<acessos>\nnull\n</acessos>");
    });
});

describe("publicação do site", () => {
    const criarPublicacao = async () => {
        const { administrador_id } = await criarSessaoAdmin();

        await PublicacaoUtil.solicitar(administrador_id);
        await filaAgendados.drain(true);

        const publicacoes = await db.select().from(blogPublicacoes).orderBy(blogPublicacoes.criado_em);

        return publicacoes.at(-1)!.id;
    };

    const ler = async (publicacaoId: string) => {
        const [publicacao] = await db.select().from(blogPublicacoes).where(eq(blogPublicacoes.id, publicacaoId));

        return publicacao!;
    };

    const acompanhar = (publicacaoId: string, consulta = 1) => {
        return BlogJobs.processarAcompanharPublicacao(criarJob({ publicacao_id: publicacaoId, consulta }));
    };

    it("dispara uma vez, acompanha e conclui", async () => {
        const publicacaoId = await criarPublicacao();

        await BlogJobs.processarPublicarSite(criarJob({ publicacao_id: publicacaoId }));
        await BlogJobs.processarPublicarSite(criarJob({ publicacao_id: publicacaoId }));
        expect(publicacaoFalsa.disparos).toBe(1);

        await acompanhar(publicacaoId);
        publicacaoFalsa.execucao = { id: "42", situacao: "em_andamento" };
        await acompanhar(publicacaoId, 2);
        expect(await ler(publicacaoId)).toMatchObject({ situacao: "em_andamento", provedor_execucao_id: "42" });
        expect(await filaAgendados.getDelayedCount()).toBeGreaterThan(0);

        publicacaoFalsa.execucao = { id: "42", situacao: "concluida" };
        await acompanhar(publicacaoId, 3);
        expect(await ler(publicacaoId)).toMatchObject({ situacao: "concluida", erro: null });
        expect(await listarAvisos()).toEqual([]);
    });

    it("avisa a recusa só na última tentativa", async () => {
        const publicacaoId = await criarPublicacao();

        publicacaoFalsa.recusar = true;
        await expect(BlogJobs.processarPublicarSite(criarJob({ publicacao_id: publicacaoId }))).rejects.toThrow();
        expect((await ler(publicacaoId)).situacao).toBe("em_andamento");

        await expect(
            BlogJobs.processarPublicarSite(criarJob({ publicacao_id: publicacaoId }, { attemptsMade: 2 })),
        ).rejects.toThrow();
        expect(await ler(publicacaoId)).toMatchObject({ situacao: "falhou", erro: expect.stringContaining("token") });
        expect(await listarAvisos()).toEqual(["O site não foi publicado"]);
    });

    it("avisa o build que falhou e o que não termina", async () => {
        const falha = await criarPublicacao();

        publicacaoFalsa.execucao = { id: "1", situacao: "falhou" };
        await acompanhar(falha);
        expect((await ler(falha)).situacao).toBe("falhou");

        const parada = await criarPublicacao();

        publicacaoFalsa.execucao = null;
        await acompanhar(parada, 60);
        expect((await ler(parada)).erro).toContain("20 minutos");
    });

    it("a cancelada por uma mais nova conta como concluída", async () => {
        const primeira = await criarPublicacao();
        const segunda = await criarPublicacao();

        publicacaoFalsa.execucao = { id: "1", situacao: "cancelada" };
        await acompanhar(primeira);
        await acompanhar(segunda);

        expect((await ler(primeira)).situacao).toBe("concluida");
        expect((await ler(segunda)).situacao).toBe("falhou");
    });
});
