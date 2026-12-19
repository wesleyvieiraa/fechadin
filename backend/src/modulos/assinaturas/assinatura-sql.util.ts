import { MESES_COBRADOS_ANUAL } from "@fechadin/shared";
import { sql } from "drizzle-orm";

import { assinaturas, planoVersoes } from "../../db/schema";

/**
 * Mensalidade em centavos para consultas com `assinaturas` e `plano_versoes` no `from`: o preço personalizado
 * substitui o do plano e a anual entra por 1/12 do valor cobrado. Não considera a cortesia.
 */
export const MENSALIDADE = sql<number>`round(
    case when ${assinaturas.ciclo} = 'anual'
        then coalesce(${assinaturas.preco_personalizado_centavos}, ${planoVersoes.preco_centavos}) * ${MESES_COBRADOS_ANUAL} / 12.0
        else coalesce(${assinaturas.preco_personalizado_centavos}, ${planoVersoes.preco_centavos})
    end
)`;

/** O mesmo prazo de `AssinaturaUtil.obterFimAcesso`, para filtrar e ordenar no banco. */
export const FIM_ACESSO = sql<Date | null>`case
    when ${assinaturas.cortesia} then ${assinaturas.cortesia_termina_em}
    else coalesce(${assinaturas.periodo_termina_em}, ${assinaturas.teste_termina_em})
end`;
