import type { CicloAssinatura } from "@fechadin/shared";
import {
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type Assinatura,
    type CartaoSalvo,
    contarDias,
    type DadosCartao,
    type DadosEmpresa,
    type DadosEscolhaPlano,
    type EnderecoCobranca,
    esquemaEnderecoCobranca,
    extrairDiaBrasilia,
    type Fatura,
    formatarDia,
    type MudancaPlano,
    obterInicioDoDiaBrasilia,
    type SimulacaoTroca,
    somarDias,
    StatusAssinatura,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";

import { STATUS_ASSINATURA, STATUS_FATURA } from "../../../../utils/Types";

/** A fatura recorrente só pede atenção perto do vencimento. */
const DIAS_ANTECEDENCIA = 10;

export const SUFIXO_CICLO: Record<CicloAssinatura, string> = { mensal: "por mês", anual: "por ano" };

/** "23/12/2026" a partir de um dia do calendário. */
export const formatarVencimento = (dia: string): string => formatarDia(obterInicioDoDiaBrasilia(dia).toISOString());

/** Dia seguinte ao último do período. */
const formatarDiaSeguinte = (fimPeriodo: string): string => {
    return formatarVencimento(somarDias(extrairDiaBrasilia(new Date(fimPeriodo)), 1));
};

/** O que a pessoa pode fazer com a escolha de um plano. */
export const ModoEscolha = { CONTRATAR: "contratar", TROCAR: "trocar", REATIVAR: "reativar" } as const;
export type ModoEscolha = (typeof ModoEscolha)[keyof typeof ModoEscolha];

const temAcesso = ({ acesso_ate }: Assinatura, agora: Date): boolean => {
    return acesso_ate !== null && new Date(acesso_ate) > agora;
};

export const obterModo = (assinatura: Assinatura, agora: Date): ModoEscolha => {
    if (assinatura.status !== StatusAssinatura.ATIVA || !temAcesso(assinatura, agora)) {
        return ModoEscolha.CONTRATAR;
    }

    return assinatura.renova ? ModoEscolha.TROCAR : ModoEscolha.REATIVAR;
};

/** Há cobrança para encerrar, ou um acesso vencido que pode virar o plano gratuito. */
export const podeCancelar = (assinatura: Assinatura, agora: Date): boolean => {
    return (
        assinatura.renova || (!assinatura.cortesia && assinatura.acesso_ate !== null && !temAcesso(assinatura, agora))
    );
};

/** Marcação do cartão; `null` quando o plano pode ser escolhido. */
export const descreverEscolhaAtual = (
    assinatura: Assinatura,
    { plano_id, ciclo }: DadosEscolhaPlano,
    agora: Date,
): string | null => {
    const { mudanca, plano, renova } = assinatura;

    if (mudanca?.plano_id === plano_id && mudanca.ciclo === ciclo) {
        return mudanca.vale_em ? `Começa em ${formatarDiaSeguinte(mudanca.vale_em)}` : "Esperando o pagamento";
    }

    const ehAtual = plano.id === plano_id && assinatura.ciclo === ciclo;

    // Com troca marcada, escolher o atual desfaz a troca.
    if (!ehAtual || mudanca || !renova) {
        return null;
    }

    return temAcesso(assinatura, agora) ? "Seu plano" : null;
};

const descreverMudanca = ({ plano_nome, ciclo, vale_em }: MudancaPlano): string => {
    return vale_em
        ? `Em ${formatarDiaSeguinte(vale_em)}, muda para o ${plano_nome} ${ciclo}.`
        : `O ${plano_nome} ${ciclo} começa assim que a fatura for paga.`;
};

/** Uma frase sobre o prazo e outra sobre o que vem depois. */
export const descreverSituacao = (assinatura: Assinatura, agora: Date): string => {
    const { status, acesso_ate, bloqueio_em, renova, cancelada_em, cortesia, mudanca } = assinatura;
    const frases: string[] = [];

    if (cortesia) {
        frases.push(
            acesso_ate
                ? `Cortesia do FechaDin até ${formatarDia(acesso_ate)}. Depois, vira o plano Grátis.`
                : "Cortesia do FechaDin, sem cobrança.",
        );
    } else if (acesso_ate && status === StatusAssinatura.BLOQUEADA) {
        frases.push(`Venceu em ${formatarDia(acesso_ate)}. Para voltar a fazer orçamentos, escolha um plano.`);
    } else if (acesso_ate && !temAcesso(assinatura, agora)) {
        const limite = bloqueio_em ? ` Novos orçamentos param depois de ${formatarDia(bloqueio_em)}.` : "";

        frases.push(`Venceu em ${formatarDia(acesso_ate)}.${limite}`);
    } else if (acesso_ate && status === StatusAssinatura.EM_TESTE) {
        frases.push(
            renova
                ? `Teste até ${formatarDia(acesso_ate)}. A primeira cobrança vem no dia seguinte.`
                : `Teste até ${formatarDia(acesso_ate)}. Se assinar agora, a cobrança só começa depois dele.`,
        );
    } else if (acesso_ate && renova) {
        frases.push(`Pago até ${formatarDia(acesso_ate)}.`);
    } else if (acesso_ate) {
        frases.push(
            cancelada_em
                ? `Cancelada. Continua valendo até ${formatarDia(acesso_ate)} e depois vira o plano Grátis.`
                : `Pago até ${formatarDia(acesso_ate)}, sem renovação.`,
        );
    } else if (!mudanca) {
        frases.push("Sem cobrança e sem prazo para acabar.");
    }

    return [...frases, ...(mudanca ? [descreverMudanca(mudanca)] : [])].join(" ");
};

type Uso = { rotulo: string; usado: number; limite: number };

/** Cotas do plano com limite, com o que já foi usado. */
export const montarUsos = ({ plano, uso }: Assinatura): Uso[] => [
    ...(plano.orcamentos_por_dia === null
        ? []
        : [{ rotulo: "Orçamentos hoje", usado: uso.hoje, limite: plano.orcamentos_por_dia }]),
    ...(plano.orcamentos_por_mes === null
        ? []
        : [{ rotulo: "Orçamentos neste mês", usado: uso.mes, limite: plano.orcamentos_por_mes }]),
];

/**
 * Faturas que pedem pagamento agora e a próxima da recorrência, que ainda pode esperar. Com cartão salvo, a
 * recorrente só pede pagamento depois do dia do débito.
 */
export const separarFaturas = (faturas: Fatura[], agora: Date, cartao: CartaoSalvo | null) => {
    const limite = somarDias(extrairDiaBrasilia(agora), cartao ? -1 : DIAS_ANTECEDENCIA);
    const pedePagamento = ({ tipo, vencimento }: Fatura) => tipo !== TipoFatura.ASSINATURA || vencimento <= limite;

    return {
        a_pagar: faturas.filter(pedePagamento),
        proxima: faturas.find((fatura) => !pedePagamento(fatura)) ?? null,
    };
};

/** Fatura do plano que já venceu ou vence hoje: o cartão novo entra pagando ela. */
export const temFaturaVencendo = ({ faturas_pendentes }: Assinatura, agora: Date): boolean => {
    return faturas_pendentes.some(
        ({ tipo, vencimento }) => tipo === TipoFatura.ASSINATURA && vencimento <= extrairDiaBrasilia(agora),
    );
};

/** "Visa final 2220"; sem a bandeira, "cartão final 2220". */
export const descreverCartao = ({ bandeira, final }: CartaoSalvo): string => {
    const conhecida = bandeira && bandeira !== "UNKNOWN";
    const nome = conhecida ? `${bandeira.charAt(0)}${bandeira.slice(1).toLowerCase()}` : "cartão";

    return `${nome} final ${final}`;
};

/** Campos do endereço no formulário; vazios sem nada informado. */
export const montarCamposEndereco = (endereco: Assinatura["endereco_cobranca"] | null) => ({
    cep: aplicarMascaraCep(endereco?.cep ?? ""),
    logradouro: endereco?.logradouro ?? "",
    numero: endereco?.numero ?? "",
    complemento: endereco?.complemento ?? "",
    bairro: endereco?.bairro ?? "",
    cidade: endereco?.cidade ?? "",
    uf: endereco?.uf ?? undefined,
});

/** Endereço já informado, se servir para a cobrança sem pedir mais nada. */
export const obterEnderecoCompleto = ({ endereco_cobranca }: Assinatura): EnderecoCobranca | null => {
    return esquemaEnderecoCobranca.safeParse(montarCamposEndereco(endereco_cobranca)).data ?? null;
};

/** Formulário do cartão com o que a empresa já informou. */
export const montarCartao = (documento: string | null, empresa: DadosEmpresa | undefined): DadosCartao => ({
    numero: "",
    nome: "",
    validade: "",
    codigo_seguranca: "",
    documento: aplicarMascaraDocumento(documento ?? ""),
    telefone: aplicarMascaraTelefone(empresa?.telefone ?? ""),
    cep: aplicarMascaraCep(empresa?.cep ?? ""),
    numero_endereco: empresa?.numero ?? "",
});

/** "Vence hoje", "Venceu em 12/12/2026". */
export const descreverVencimento = (vencimento: string, agora: Date): string => {
    const dias = contarDias(extrairDiaBrasilia(agora), vencimento);

    if (dias === 0) {
        return "Vence hoje";
    }

    return `${dias > 0 ? "Vence" : "Venceu"} em ${formatarVencimento(vencimento)}`;
};

/** "Paga em 16/12/2026" ou o vencimento, conforme o status. */
export const descreverFatura = ({ status, pago_em, vencimento }: Fatura, agora: Date): string => {
    if (status === StatusFatura.PENDENTE) {
        return descreverVencimento(vencimento, agora);
    }

    return pago_em ? `Paga em ${formatarDia(pago_em)}` : `Vencimento em ${formatarVencimento(vencimento)}`;
};

export const obterCarimboAssinatura = ({ status, cancelada_em, cortesia }: Assinatura) => {
    if (cortesia) {
        return { rotulo: "Cortesia", variante: "sucesso" as const };
    }

    return cancelada_em ? { rotulo: "Cancelada", variante: "neutro" as const } : STATUS_ASSINATURA[status];
};

export const obterCarimboFatura = ({ status, vencimento }: Fatura, agora: Date) => {
    return status === StatusFatura.PENDENTE && vencimento < extrairDiaBrasilia(agora)
        ? { rotulo: "Vencida", variante: "alerta" as const }
        : STATUS_FATURA[status];
};

/** O que muda para a pessoa quando ela confirma a troca. */
export const descreverTroca = ({ imediata, valor_centavos, vale_em }: SimulacaoTroca): string => {
    if (!imediata) {
        return `Você continua no plano atual até ${formatarDia(vale_em!)}, que já está pago. Nada é cobrado agora.`;
    }

    return valor_centavos > 0
        ? "O plano novo começa assim que o pagamento cair. Até lá, nada muda."
        : "A diferença é pequena e fica por nossa conta. O plano novo começa agora.";
};
