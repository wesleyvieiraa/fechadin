import { z } from "zod";

import { CAMPOS_UTM } from "../origem-cadastro";
import { esquemaLoginWhatsapp, esquemaSenhaNova, esquemaWhatsapp } from "./autenticacao";
import { camposRamo, exigirRamoOutro } from "./ramo";

const campoClique = z.string().max(500).optional();

/**
 * Dados para atribuir o cadastro a um anúncio. Sem `consentimento_anuncios`, o backend descarta os identificadores e
 * não envia conversão. `evento_id` é o mesmo usado no Pixel do navegador, para a Meta não contar duas vezes.
 */
export const esquemaAtribuicaoCadastro = z.object({
    consentimento_anuncios: z.boolean(),
    evento_id: z.uuid(),
    gclid: campoClique,
    gbraid: campoClique,
    wbraid: campoClique,
    fbc: campoClique,
    fbp: campoClique,
});

export type AtribuicaoCadastro = z.infer<typeof esquemaAtribuicaoCadastro>;

const esquemaCampos = z.object({
    nome: z.string().trim().min(1, "Informe seu nome.").max(120, "Use até 120 caracteres no nome."),
    email: z.email("Informe um e-mail válido.").max(254, "Informe um e-mail válido."),
    whatsapp: esquemaWhatsapp,
    ...camposRamo,
    plano_id: z.uuid("Escolha um plano."),
    senha: esquemaSenhaNova,
    aceite_termos: z.literal(true, "Aceite os termos, as políticas e o acordo de tratamento de dados para continuar."),
});

/** Formulário da landing; `esquemaCadastro` acrescenta o código recebido e a origem da visita. */
export const esquemaDadosCadastro = exigirRamoOutro(esquemaCampos);

export type DadosFormularioCadastro = z.infer<typeof esquemaDadosCadastro>;

export const esquemaCadastro = exigirRamoOutro(
    esquemaCampos.extend({
        codigo: esquemaLoginWhatsapp.shape.codigo,
        origem: z.partialRecord(z.enum(CAMPOS_UTM), z.string().max(200)),
        atribuicao: esquemaAtribuicaoCadastro,
        /** Cupom do link da landing (`?cupom=`), sugerido na contratação; inválido é ignorado. */
        cupom: z.string().max(100).optional(),
    }),
);

export type DadosCadastro = z.infer<typeof esquemaCadastro>;
