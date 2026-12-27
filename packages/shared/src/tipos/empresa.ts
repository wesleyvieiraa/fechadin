import type { ChaveFuncionalidade } from "../enums/funcionalidade";
import type { RamoAtividade } from "../enums/ramo-atividade";
import type { StatusAssinatura } from "../enums/status-assinatura";
import type { DadosFuncionalidadesEmpresa } from "../esquemas/empresa";
import type { Assinatura, MudancaPlano } from "./assinatura";

/** Empresa assinante vista pelo painel administrativo. */
export type Empresa = {
    id: string;
    nome: string;
    ramo: RamoAtividade;
    /** Ramo escrito pelo usuário, só com `ramo` igual a "outro"; `null` em contas antigas. */
    ramo_outro: string | null;
    wa_id: string;
    email: string;
    plano_nome: string;
    assinatura_status: StatusAssinatura;
    teste_termina_em: string | null;
    /** Ainda não pagou nem contratou: o teste pode ser esticado, mesmo depois de terminar. */
    pode_alterar_teste: boolean;
    cortesia: boolean;
    bloqueio_manual: boolean;
    criado_em: string;
};

/** Cotas e módulos que a versão do plano dá, antes das mudanças feitas só para o cliente. */
export type CondicoesPlano = {
    orcamentos_por_dia: number | null;
    orcamentos_por_mes: number | null;
    funcionalidades: ChaveFuncionalidade[];
};

/** Cliente com a assinatura, como o suporte vê. */
export type EmpresaDetalhada = Empresa & {
    nome_dono: string;
    documento: string | null;
    assinatura: Omit<
        Assinatura,
        | "plano"
        | "preco_personalizado"
        | "mudanca"
        | "faturas_pendentes"
        | "documento"
        | "endereco_cobranca"
        | "cupom_sugerido"
        | "cartao"
    > & {
        plano: { id: string; nome: string; gratuito: boolean } & CondicoesPlano;
        mudanca: Omit<MudancaPlano, "preco_centavos"> | null;
    };
    condicoes_plano: CondicoesPlano;
    sobreposicoes: DadosFuncionalidadesEmpresa;
    /** Preços por mês; `null` sem permissão para ver valores. */
    valores: { preco_plano_centavos: number; preco_personalizado_centavos: number | null } | null;
    pode_trocar_plano: boolean;
    pode_definir_preco: boolean;
};
