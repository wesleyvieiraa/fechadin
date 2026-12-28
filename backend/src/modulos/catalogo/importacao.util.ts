import {
    type DadosImportacaoCatalogo,
    type DadosItemCatalogo,
    type ItemLido,
    OrigemItemCatalogo,
    type ResultadoImportacao,
} from "@fechadin/shared";

import { db, type Transacao } from "../../db/conexao";
import * as CatalogoItemUtil from "./catalogo-item.util";
import * as NomeItemUtil from "./nome-item.util";

/** Os itens do catálogo por nome ou apelido, para procurar cada item da tabela sem outra consulta. */
const agruparPorTermo = (encontrados: CatalogoItemUtil.ItemEncontrado[]) => {
    const porTermo = new Map<string, CatalogoItemUtil.ItemEncontrado[]>();

    for (const encontrado of encontrados) {
        porTermo.set(encontrado.termo, [...(porTermo.get(encontrado.termo) ?? []), encontrado]);
    }

    const buscar = ({ nome, unidade }: Pick<DadosItemCatalogo, "nome" | "unidade">) => {
        const iguais = porTermo.get(NomeItemUtil.normalizarNome(nome));

        return iguais?.find((item) => NomeItemUtil.ehMesmaUnidade(item.unidade, unidade));
    };

    return { buscar };
};

/** Junta a cada item lido o que o catálogo já tem; a linha idêntica a uma anterior sai. */
export const comparar = async (
    empresaId: string,
    itens: Omit<ItemLido, "existente" | "repetido">[],
): Promise<ItemLido[]> => {
    const encontrados = await CatalogoItemUtil.listarPorNome(
        db,
        empresaId,
        itens.map(({ nome }) => nome),
    );
    const { buscar } = agruparPorTermo(encontrados);
    const vistos = new Map<string, Set<string>>();

    return itens.flatMap((item) => {
        const encontrado = buscar(item);
        const chave = encontrado?.id ?? NomeItemUtil.montarChave(item.nome, item.unidade);
        const precos = item.precos_centavos.join("|");
        const anteriores = vistos.get(chave);

        if (anteriores?.has(precos)) {
            return [];
        }

        vistos.set(chave, new Set([...(anteriores ?? []), precos]));

        return {
            ...item,
            existente: encontrado ? { nome: encontrado.nome, preco_centavos: encontrado.preco_centavos } : null,
            repetido: anteriores !== undefined,
        };
    });
};

/** Cria os novos e troca o preço dos que existem. Depois do commit, chame `CatalogoJobs.avisarMudanca`. */
export const gravar = async (
    transacao: Transacao,
    empresaId: string,
    itens: DadosImportacaoCatalogo["itens"],
): Promise<ResultadoImportacao> => {
    await CatalogoItemUtil.travar(transacao, empresaId);

    const encontrados = await CatalogoItemUtil.listarPorNome(
        transacao,
        empresaId,
        itens.map(({ nome }) => nome),
    );
    const { buscar } = agruparPorTermo(encontrados);
    const precos = new Map<string, number>(encontrados.map(({ id, preco_centavos }) => [id, preco_centavos]));
    const novos = new Map<string, DadosItemCatalogo>();
    const resultado: ResultadoImportacao = { criados: 0, atualizados: 0, iguais: 0, conflitos: [] };

    for (const [posicao, { preco_atual_centavos, ...dados }] of itens.entries()) {
        const encontrado = buscar(dados);
        const chave = NomeItemUtil.montarChave(dados.nome, dados.unidade);
        const atual = encontrado
            ? { nome: encontrado.nome, preco_centavos: precos.get(encontrado.id)! }
            : novos.get(chave);

        if (!atual) {
            novos.set(chave, dados);
        } else if (atual.preco_centavos === dados.preco_centavos) {
            resultado.iguais += 1;
        } else if (encontrado && atual.preco_centavos === preco_atual_centavos) {
            await CatalogoItemUtil.mudarPreco(transacao, empresaId, encontrado.id, dados.preco_centavos);
            precos.set(encontrado.id, dados.preco_centavos);
            resultado.atualizados += 1;
        } else {
            const { nome, preco_centavos } = atual;

            resultado.conflitos.push({ posicao, existente: { nome, preco_centavos } });
        }
    }

    await CatalogoItemUtil.criarVarios(transacao, empresaId, [...novos.values()], OrigemItemCatalogo.IMPORTACAO);

    return { ...resultado, criados: novos.size };
};
