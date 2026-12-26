import type { ChaveFuncionalidade } from "../enums/funcionalidade";

export type PlanoVersao = {
    id: string;
    numero: number;
    preco_centavos: number;
    /** `null` quando não há limite no período; pelo menos um dos dois é preenchido. */
    orcamentos_por_dia: number | null;
    orcamentos_por_mes: number | null;
    funcionalidades: ChaveFuncionalidade[];
    criado_em: string;
};

export type Plano = {
    id: string;
    nome: string;
    arquivado_em: string | null;
    /** Mostra o selo "Mais vendido"; no máximo um plano por vez. */
    mais_vendido: boolean;
    /** Versão mais recente, a que vale para novas assinaturas. */
    versao_atual: PlanoVersao;
};

export type PlanoDetalhado = Plano & {
    /** Todas as versões, da mais nova para a mais antiga. */
    versoes: PlanoVersao[];
};

/** Plano oferecido no cadastro da landing. */
export type PlanoPublico = Pick<Plano, "id" | "nome" | "mais_vendido"> &
    Pick<PlanoVersao, "preco_centavos" | "orcamentos_por_dia" | "orcamentos_por_mes" | "funcionalidades">;

export type OpcoesCadastro = {
    planos: PlanoPublico[];
    dias_teste: number;
};
