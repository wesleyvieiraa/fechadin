import type { DadosConfiguracao } from "@fechadin/shared";

import type { Db, Transacao } from "../../db/conexao";
import { configuracoes } from "../../db/schema";

/** Lê a configuração global, criando a linha com os valores padrão na primeira vez. */
export const buscar = async (transacao: Db | Transacao): Promise<DadosConfiguracao> => {
    const consultar = () => {
        return transacao
            .select({
                dias_teste: configuracoes.dias_teste,
                agrupamento_segundos: configuracoes.agrupamento_segundos,
                comissao_link_percentual: configuracoes.comissao_link_percentual,
            })
            .from(configuracoes);
    };
    const [configuracao] = await consultar();

    if (configuracao) {
        return configuracao;
    }

    await transacao.insert(configuracoes).values({}).onConflictDoNothing();

    const [criada] = await consultar();

    return criada!;
};

export const editar = async (transacao: Transacao, dados: DadosConfiguracao) => {
    const antes = await buscar(transacao);

    await transacao.update(configuracoes).set(dados);

    return { antes, depois: await buscar(transacao) };
};
