import { z } from "zod";

export const esquemaAprovacaoOrcamento = z.object({
    nome: z.string().trim().min(3, "Informe seu nome completo.").max(120, "Use até 120 caracteres no nome."),
});

export type DadosAprovacaoOrcamento = z.infer<typeof esquemaAprovacaoOrcamento>;

export const esquemaPedidoAlteracao = z.object({
    mensagem: z.string().trim().min(1, "Conte o que você quer mudar.").max(1000, "Use até 1.000 caracteres."),
});

export type DadosPedidoAlteracao = z.infer<typeof esquemaPedidoAlteracao>;
