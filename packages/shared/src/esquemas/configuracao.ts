import { z } from "zod";

export const esquemaConfiguracao = z.object({
    dias_teste: z
        .number("Informe os dias de teste.")
        .int("Informe um número inteiro de dias.")
        .min(1, "O teste precisa ter pelo menos 1 dia.")
        .max(365, "O teste pode ter até 365 dias."),
    agrupamento_segundos: z
        .number("Informe o tempo em segundos.")
        .int("Informe um número inteiro de segundos.")
        .min(5, "Use pelo menos 5 segundos.")
        .max(300, "Use até 300 segundos."),
    comissao_link_percentual: z
        .number("Informe a comissão.")
        .min(0, "A comissão não pode ser negativa.")
        .max(20, "Use até 20%.")
        .refine((percentual) => Number(percentual.toFixed(2)) === percentual, "Use até 2 casas na comissão."),
});

export type DadosConfiguracao = z.infer<typeof esquemaConfiguracao>;
