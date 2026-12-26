import { somarDias } from "@fechadin/shared";
import type { Job } from "bullmq";

import { filaIa } from "../../filas/filas";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import * as NotificacaoAdminUtil from "../notificacoes-admin/notificacao-admin.util";
import * as BuscaUtil from "./busca.util";
import * as PostUtil from "./post.util";
import * as PublicacaoUtil from "./publicacao.util";
import * as RedacaoUtil from "./redacao.util";
import * as SugestaoUtil from "./sugestao.util";
import * as TemaUtil from "./tema.util";

export const JOB_AGENDAR_RASCUNHO = "blog.agendar_rascunho";
export const JOB_VERIFICAR_REVISOES = "blog.verificar_revisoes";
export const JOB_SINCRONIZAR_BUSCAS = "blog.sincronizar_buscas";
export const JOB_REDIGIR_POST = "blog.redigir_post";
export const JOB_REVISAR_POST = "blog.revisar_post";

const DIAS_ENTRE_REVISOES = 60;
const MAXIMO_REVISOES = 3;

const avisar = async (chave: string, titulo: string, mensagem: string, caminho: string) => {
    await NotificacaoAdminUtil.registrar([
        { tipo: "blog", chave: `blog:${chave}`, titulo, mensagem, dados: { caminho_blog: caminho } },
    ]);
};

export const processarSincronizarBuscas = async () => {
    await BuscaUtil.sincronizar();
};

/** Roda toda segunda; só a primeira do mês gera post ou aviso. */
export const processarAgendarRascunho = async () => {
    const hoje = PostUtil.obterHoje();
    const mes = hoje.slice(0, 7);

    if (Number(hoje.slice(8)) > 7) {
        return;
    }

    const pendente = await PostUtil.buscarRascunhoIaPendente();

    if (pendente) {
        return avisar(
            `rascunho_pendente:${mes}`,
            "Rascunho do blog esperando revisão",
            `"${pendente.conteudo.titulo}" ainda não foi publicado. O próximo post sai depois que você publicar ou excluir este.`,
            `/blog/posts/${pendente.id}`,
        );
    }

    const tema = await TemaUtil.buscarPrimeiro();

    if (!tema) {
        return avisar(
            `sem_tema:${mes}`,
            "O blog está sem temas",
            "O post deste mês não foi escrito porque a fila está vazia. Inclua um tema e use Gerar agora.",
            "/blog/temas",
        );
    }

    await TemaUtil.enfileirarRedacao(tema.id, JOB_REDIGIR_POST);
};

export const processarRedigirPost = async (job: Job<{ tema_id: string }>) => {
    const { tema_id } = job.data;

    try {
        const post = await RedacaoUtil.redigir(tema_id);

        if (post) {
            await avisar(
                `rascunho:${post.id}`,
                "Rascunho do blog pronto",
                `"${post.conteudo.titulo}" está pronto para revisar.`,
                `/blog/posts/${post.id}`,
            );
        }
    } catch (erro) {
        await avisar(
            `redacao_falhou:${tema_id}:${job.timestamp}`,
            "A IA não conseguiu escrever o post",
            "O tema continua na fila. Tente de novo com Gerar agora.",
            "/blog/temas",
        );

        throw erro;
    } finally {
        TempoRealUtil.emitirParaAdmin("blog.atualizado");
    }
};

/** Manda para a IA até 3 posts com o prazo vencido, no máximo uma vez a cada 60 dias. */
export const processarVerificarRevisoes = async () => {
    const hoje = PostUtil.obterHoje();
    const ultima = await SugestaoUtil.buscarUltimaData();

    if (ultima && ultima > new Date(`${somarDias(hoje, -DIAS_ENTRE_REVISOES)}T23:59:59-03:00`)) {
        return;
    }

    const posts = await PostUtil.listarParaRevisao(MAXIMO_REVISOES);

    for (const { id } of posts) {
        await filaIa.add(JOB_REVISAR_POST, { post_id: id }, { jobId: `blog-revisao-${id}-${hoje}` });
    }
};

export const processarRevisarPost = async (job: Job<{ post_id: string }>) => {
    const { post_id } = job.data;

    try {
        if (await RedacaoUtil.revisar(post_id)) {
            await avisar(
                `revisao:${post_id}:${PostUtil.obterHoje()}`,
                "Sugestão para um post do blog",
                `A IA revisou "${await RedacaoUtil.buscarTitulo(post_id)}". Veja a sugestão e decida.`,
                "/blog/sugestoes",
            );
        }
    } catch (erro) {
        await avisar(
            `revisao_falhou:${post_id}:${job.timestamp}`,
            "A IA não conseguiu revisar um post",
            `"${await RedacaoUtil.buscarTitulo(post_id)}" continua no site como está.`,
            `/blog/posts/${post_id}`,
        );

        throw erro;
    }
};

export const processarPublicarSite = async (job: Job<{ publicacao_id: string }>) => {
    const ultimaTentativa = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

    await PublicacaoUtil.disparar(job.data.publicacao_id, ultimaTentativa);
};

export const processarAcompanharPublicacao = async (job: Job<PublicacaoUtil.DadosAcompanhamento>) => {
    await PublicacaoUtil.acompanhar(job.data);
};
