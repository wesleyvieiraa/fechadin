import { z } from "zod";

import { ehCaminhoInterno, listarLinks } from "../blog";
import { NaturezaPost, TipoBlocoPost } from "../enums/blog";
import { RamoAtividade } from "../enums/ramo-atividade";
import { esquemaFiltrosListagem } from "./listagem";

const esquemaTextoBloco = z
    .string()
    .trim()
    .min(1, "Escreva o texto do bloco ou remova o bloco.")
    .max(3_000, "Use até 3.000 caracteres por bloco.");

const esquemaItensBloco = z
    .array(z.string().trim().min(1, "Escreva o item ou remova a linha.").max(600, "Use até 600 caracteres por item."))
    .min(1, "A lista precisa de pelo menos um item.")
    .max(40, "Use até 40 itens por lista.");

export const esquemaBlocoPost = z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal(TipoBlocoPost.PARAGRAFO), texto: esquemaTextoBloco }),
    z.object({ tipo: z.literal(TipoBlocoPost.SUBTITULO), texto: esquemaTextoBloco }),
    z.object({ tipo: z.literal(TipoBlocoPost.LISTA), itens: esquemaItensBloco }),
    z.object({ tipo: z.literal(TipoBlocoPost.PASSOS), itens: esquemaItensBloco }),
]);

export type BlocoPost = z.infer<typeof esquemaBlocoPost>;

const camposConteudo = {
    titulo: z
        .string()
        .trim()
        .min(10, "Escreva um título com pelo menos 10 letras.")
        .max(110, "Use até 110 caracteres."),
    descricao: z
        .string()
        .trim()
        .min(30, "Escreva a descrição que aparece no Google.")
        .max(200, "Use até 200 caracteres na descrição."),
    resumo: z.string().trim().min(20, "Escreva o resumo do cartão.").max(200, "Use até 200 caracteres no resumo."),
    blocos: z
        .array(esquemaBlocoPost)
        .min(1, "O post precisa de pelo menos um bloco.")
        .max(120, "Use até 120 blocos.")
        .refine((blocos) => listarLinks(blocos).every(ehCaminhoInterno), {
            message: "Os links só apontam para o próprio site, no formato [texto](/pagina/).",
        }),
};

/** O que aparece no site. */
export const esquemaConteudoPost = z.object(camposConteudo);

export type ConteudoPost = z.infer<typeof esquemaConteudoPost>;

const esquemaEnderecoPost = z
    .string()
    .trim()
    .min(3, "Informe o endereço do post.")
    .max(80, "Use até 80 caracteres no endereço.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use só letras minúsculas sem acento, números e hífen.");

export const esquemaPost = z.object({
    endereco: esquemaEnderecoPost,
    natureza: z.enum(NaturezaPost, "Escolha o tipo do post."),
    ...camposConteudo,
});

export type DadosPost = z.infer<typeof esquemaPost>;

export const esquemaPrazoRevisao = z.object({
    revisar_em: z.iso.date("Informe uma data válida."),
});

export type DadosPrazoRevisao = z.infer<typeof esquemaPrazoRevisao>;

export const esquemaArquivamentoPost = z.object({
    /** `null`: o endereço antigo responde 404. */
    redirecionar_para: z.string().refine(ehCaminhoInterno, "Escolha uma página do site.").nullable(),
});

export type DadosArquivamentoPost = z.infer<typeof esquemaArquivamentoPost>;

export const SITUACOES_POST = ["todas", "rascunho", "publicado", "arquivado", "revisar"] as const;

export type SituacaoPost = (typeof SITUACOES_POST)[number];

export const esquemaFiltrosPosts = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_POST),
    ordenar_por: z.enum(["titulo", "atualizado_em", "revisar_em", "cliques"]),
});

export type FiltrosPosts = z.infer<typeof esquemaFiltrosPosts>;

export const esquemaTemaBlog = z.object({
    titulo: z.string().trim().min(5, "Descreva o tema.").max(160, "Use até 160 caracteres no tema."),
    palavra_chave: z.string().trim().max(100, "Use até 100 caracteres na busca."),
    ramo: z.enum(RamoAtividade, "Escolha um ramo da lista.").nullable(),
    observacoes: z.string().trim().max(2_000, "Use até 2.000 caracteres nas observações."),
});

export type DadosTemaBlog = z.infer<typeof esquemaTemaBlog>;

export const esquemaOrdemTemas = z.object({ tema_ids: z.array(z.uuid("Tema inválido.")).min(1).max(500) });

export type DadosOrdemTemas = z.infer<typeof esquemaOrdemTemas>;

/** Link escolhido no editor; quem valida o destino é o schema do bloco. */
export const esquemaLinkPost = z.object({
    caminho: z.string().min(1, "Escolha a página."),
    rotulo: z
        .string()
        .trim()
        .min(1, "Escreva o texto do link.")
        .regex(/^[^[\]\n]+$/, "Use uma linha só, sem colchetes."),
});

export type DadosLinkPost = z.infer<typeof esquemaLinkPost>;
