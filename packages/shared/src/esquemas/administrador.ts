import { z } from "zod";

import { PermissaoAdmin } from "../enums/permissao-admin";
import { descreverDependenciaFaltando } from "../permissoes-admin";
import { esquemaFiltrosListagem } from "./listagem";

const TAMANHO_MINIMO_SENHA = 12;

export const esquemaPerfilAcesso = z.object({
    nome: z.string().trim().min(1, "Informe o nome do perfil.").max(60, "Use até 60 caracteres no nome."),
    descricao: z.string().trim().max(200, "Use até 200 caracteres na descrição."),
    permissoes: z
        .array(z.enum(PermissaoAdmin, "Há uma permissão inválida."))
        .min(1, "Marque pelo menos uma permissão.")
        .superRefine((permissoes, contexto) => {
            const mensagem = descreverDependenciaFaltando(permissoes);

            if (mensagem) {
                contexto.addIssue({ code: "custom", message: mensagem });
            }
        }),
});

export type DadosPerfilAcesso = z.infer<typeof esquemaPerfilAcesso>;

const esquemaSenha = z.string().min(TAMANHO_MINIMO_SENHA, `Use ${TAMANHO_MINIMO_SENHA} caracteres ou mais.`).max(200);

export const esquemaNovoAdministrador = z.object({
    nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres no nome."),
    email: z.email("Informe um e-mail válido."),
    senha: esquemaSenha,
    perfil_id: z.uuid("Escolha um perfil de acesso."),
    sobreposicoes: z.partialRecord(z.enum(PermissaoAdmin), z.boolean()),
});

export type DadosAdministrador = z.infer<typeof esquemaNovoAdministrador>;

/** Senha vazia mantém a atual. */
export const esquemaEdicaoAdministrador = esquemaNovoAdministrador.extend({
    senha: esquemaSenha.or(z.literal("")),
});

export const esquemaFiltrosAdministradores = esquemaFiltrosListagem.extend({
    ordenar_por: z.enum(["nome", "criado_em"]),
});

export type FiltrosAdministradores = z.infer<typeof esquemaFiltrosAdministradores>;
