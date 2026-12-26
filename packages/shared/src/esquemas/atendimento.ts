import { z } from "zod";

import {
    MAXIMO_ANEXOS_ATENDIMENTO,
    TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES,
    TIPOS_ANEXO_ATENDIMENTO,
} from "../constantes";
import { StatusAtendimento, TipoAtendimento } from "../enums/atendimento";
import { esquemaFiltrosListagem } from "./listagem";

const PREFIXOS_ANEXO = TIPOS_ANEXO_ATENDIMENTO.map((tipo) => `data:${tipo};base64,`);
const TAMANHO_MAXIMO_BASE64 = Math.ceil(TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES / 3) * 4;

/** Imagem como data URL (`data:image/png;base64,...`). */
const esquemaAnexo = z
    .string()
    .refine(
        (anexo) => PREFIXOS_ANEXO.some((prefixo) => anexo.startsWith(prefixo)),
        "Envie imagens em PNG, JPG ou WebP.",
    )
    .refine(
        (anexo) => anexo.length - (anexo.indexOf(",") + 1) <= TAMANHO_MAXIMO_BASE64,
        "Cada imagem pode ter até 5 MB.",
    );

const esquemaTexto = z.string().trim().min(1, "Escreva a mensagem.").max(4000, "Use até 4.000 caracteres na mensagem.");

/** Mensagem da empresa em um atendimento já aberto. */
export const esquemaMensagemAtendimento = z.object({
    mensagem: esquemaTexto,
    anexos: z.array(esquemaAnexo).max(MAXIMO_ANEXOS_ATENDIMENTO, "Envie até 3 imagens."),
});

export type DadosMensagemAtendimento = z.infer<typeof esquemaMensagemAtendimento>;

export const esquemaAtendimento = esquemaMensagemAtendimento.extend({
    tipo: z.enum(TipoAtendimento, "Escolha o tipo do atendimento."),
    assunto: z.string().trim().min(1, "Informe o assunto.").max(120, "Use até 120 caracteres no assunto."),
});

export type DadosAtendimento = z.infer<typeof esquemaAtendimento>;

export const esquemaFiltrosAtendimentos = esquemaFiltrosListagem.pick({ page: true, rows: true });

export type FiltrosAtendimentos = z.infer<typeof esquemaFiltrosAtendimentos>;

/** Resposta do admin. */
export const esquemaRespostaAtendimento = z.object({ mensagem: esquemaTexto });

export type DadosRespostaAtendimento = z.infer<typeof esquemaRespostaAtendimento>;

export const esquemaStatusAtendimento = z.object({ status: z.enum(StatusAtendimento, "Escolha a situação.") });

export type DadosStatusAtendimento = z.infer<typeof esquemaStatusAtendimento>;

export const SITUACOES_ATENDIMENTO_ADMIN = ["todas", ...Object.values(StatusAtendimento)] as const;

export type SituacaoAtendimentoAdmin = (typeof SITUACOES_ATENDIMENTO_ADMIN)[number];

export const TIPOS_FILTRO_ATENDIMENTO = ["todos", ...Object.values(TipoAtendimento)] as const;

export type TipoFiltroAtendimento = (typeof TIPOS_FILTRO_ATENDIMENTO)[number];

/** Lista do admin; a busca procura no assunto e na empresa. */
export const esquemaFiltrosAtendimentosAdmin = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_ATENDIMENTO_ADMIN),
    tipo: z.enum(TIPOS_FILTRO_ATENDIMENTO),
    ordenar_por: z.enum(["ultima_mensagem_em", "criado_em"]),
});

export type FiltrosAtendimentosAdmin = z.infer<typeof esquemaFiltrosAtendimentosAdmin>;
