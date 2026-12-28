import {
    calcularPrecoCiclo,
    CicloAssinatura,
    type DadosPrazoTeste,
    extrairDiaBrasilia,
    obterFimDoDiaBrasilia,
    somarDias,
    StatusAssinatura,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { env } from "../../config/env";
import type { Db, Transacao } from "../../db/conexao";
import { assinaturas, planos, planoVersoes } from "../../db/schema";
import { complementarContexto } from "../../utils/contexto-execucao";
import { ErroApi } from "../../utils/erros";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as PlanoUtil from "../planos/plano.util";

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

/** Fim do último dia do teste, contando `diasTeste` dias depois de `inicio`. */
export const calcularFimTeste = (inicio: Date, diasTeste: number): Date => {
    return obterFimDoDiaBrasilia(extrairDiaBrasilia(new Date(inicio.getTime() + diasTeste * MILISSEGUNDOS_POR_DIA)));
};

export type AssinaturaEmpresa = typeof assinaturas.$inferSelect;

type MudancasAssinatura = Partial<typeof assinaturas.$inferInsert>;

/**
 * Trava a assinatura até o fim da transação, para duas mudanças não se cruzarem; `undefined` quando não existe.
 * Também põe a empresa no contexto de execução, que identifica as chamadas seguintes ao provedor.
 */
export const travar = async (transacao: Transacao, empresaId: string): Promise<AssinaturaEmpresa | undefined> => {
    complementarContexto({ empresa_id: empresaId });

    const [assinatura] = await transacao
        .select()
        .from(assinaturas)
        .where(eq(assinaturas.empresa_id, empresaId))
        .for("update");

    return assinatura;
};

/** Grava as mudanças e devolve a assinatura como ficou. */
export const atualizar = async (transacao: Transacao, assinaturaId: string, mudancas: MudancasAssinatura) => {
    const [assinatura] = await transacao
        .update(assinaturas)
        .set(mudancas)
        .where(eq(assinaturas.id, assinaturaId))
        .returning();

    return assinatura!;
};

/** Nome do plano e preço mensal de uma versão. */
export const buscarVersao = async (transacao: Db | Transacao, planoVersaoId: string) => {
    const [versao] = await transacao
        .select({
            id: planoVersoes.id,
            plano_id: planos.id,
            plano_nome: planos.nome,
            preco_centavos: planoVersoes.preco_centavos,
        })
        .from(planoVersoes)
        .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
        .where(eq(planoVersoes.id, planoVersaoId));

    return versao!;
};

export type VersaoPlano = Awaited<ReturnType<typeof buscarVersao>>;

type PrecoAssinatura = Pick<AssinaturaEmpresa, "plano_versao_id" | "preco_personalizado_centavos">;

/** Versão com o preço personalizado no lugar, que só vale para o plano em que foi dado. */
const aplicarPreco = async (
    transacao: Db | Transacao,
    { plano_versao_id, preco_personalizado_centavos }: PrecoAssinatura,
    versao: VersaoPlano,
): Promise<VersaoPlano> => {
    if (preco_personalizado_centavos === null) {
        return versao;
    }

    const atual = versao.id === plano_versao_id ? versao : await buscarVersao(transacao, plano_versao_id);

    return atual.plano_id === versao.plano_id ? { ...versao, preco_centavos: preco_personalizado_centavos } : versao;
};

/** Versão com o preço que esta empresa paga; sem `planoVersaoId`, a do plano em vigor. */
export const buscarVersaoDaEmpresa = async (
    transacao: Db | Transacao,
    assinatura: PrecoAssinatura,
    planoVersaoId = assinatura.plano_versao_id,
) => {
    return aplicarPreco(transacao, assinatura, await buscarVersao(transacao, planoVersaoId));
};

/** Colunas que põem a versão em vigor; mudar de plano tira o preço personalizado. */
export const montarVersaoEmVigor = async (transacao: Transacao, assinatura: PrecoAssinatura, planoVersaoId: string) => {
    const [atual, nova] = await Promise.all([
        buscarVersao(transacao, assinatura.plano_versao_id),
        buscarVersao(transacao, planoVersaoId),
    ]);

    return {
        plano_versao_id: planoVersaoId,
        preco_personalizado_centavos: atual.plano_id === nova.plano_id ? assinatura.preco_personalizado_centavos : null,
    };
};

/** Versão atual de um plano pago que ainda pode ser escolhido, com o preço da empresa; lança 422 nos outros casos. */
export const buscarVersaoContratavel = async (
    transacao: Transacao,
    assinatura: PrecoAssinatura,
    planoId: string,
): Promise<VersaoPlano> => {
    const plano = await PlanoUtil.buscar(transacao, planoId);
    const { id, preco_centavos } = plano.versao_atual;

    if (plano.arquivado_em || preco_centavos === 0) {
        throw new ErroApi(422, "Esse plano não está disponível para assinar. Escolha outro.");
    }

    return aplicarPreco(transacao, assinatura, {
        id,
        plano_id: plano.id,
        plano_nome: plano.nome,
        preco_centavos,
    });
};

/** Valor de um ciclo e a descrição que aparece na fatura. */
export const montarCobranca = ({ plano_nome, preco_centavos }: VersaoPlano, ciclo: CicloAssinatura) => ({
    valor_centavos: calcularPrecoCiclo(preco_centavos, ciclo),
    descricao: `Plano ${plano_nome} ${ciclo}`,
});

/** Último instante da cortesia, do período pago ou, sem pagamento, do teste; `null` sem prazo. */
export const obterFimAcesso = ({
    cortesia,
    cortesia_termina_em,
    periodo_termina_em,
    teste_termina_em,
}: Pick<
    AssinaturaEmpresa,
    "cortesia" | "cortesia_termina_em" | "periodo_termina_em" | "teste_termina_em"
>): Date | null => {
    return cortesia ? cortesia_termina_em : (periodo_termina_em ?? teste_termina_em);
};

export const temAcessoVigente = (assinatura: AssinaturaEmpresa, agora = new Date()): boolean => {
    const fimAcesso = obterFimAcesso(assinatura);

    return fimAcesso !== null && fimAcesso > agora;
};

/** Período pago em andamento: só nele há troca de plano, pacote extra e reativação. */
export const temPeriodoPago = (assinatura: AssinaturaEmpresa, agora = new Date()): boolean => {
    const { status, periodo_termina_em } = assinatura;

    return status === StatusAssinatura.ATIVA && periodo_termina_em !== null && periodo_termina_em > agora;
};

/** Fim do último dia de tolerância depois do fim do acesso. */
export const calcularBloqueio = (fimAcesso: Date): Date => {
    return obterFimDoDiaBrasilia(somarDias(extrairDiaBrasilia(fimAcesso), env.PAGAMENTO_CARENCIA_DIAS));
};

/** Mudança de plano marcada apagada. */
export const SEM_MUDANCA = { proxima_plano_versao_id: null, proximo_ciclo: null, mudanca_em: null };

/** Cartão salvo apagado. */
export const SEM_CARTAO = { provedor_cartao_token: null, cartao_bandeira: null, cartao_final: null };

/** Passa para o plano gratuito ou, sem nenhum cadastrado, encerra o acesso. */
export const mudarParaGratuito = async (transacao: Transacao, assinatura: AssinaturaEmpresa) => {
    const gratuito = (await PlanoUtil.listarPublicos()).find(({ preco_centavos }) => preco_centavos === 0);
    const versaoId = gratuito && (await PlanoUtil.buscar(transacao, gratuito.id)).versao_atual.id;

    return atualizar(transacao, assinatura.id, {
        ...SEM_MUDANCA,
        ...SEM_CARTAO,
        plano_versao_id: versaoId ?? assinatura.plano_versao_id,
        status: versaoId ? StatusAssinatura.ATIVA : StatusAssinatura.CANCELADA,
        ciclo: CicloAssinatura.MENSAL,
        teste_termina_em: null,
        periodo_termina_em: null,
        cancelada_em: null,
        provedor_assinatura_id: null,
        preco_personalizado_centavos: null,
        cortesia: false,
        cortesia_termina_em: null,
        cupom_id: null,
        cupom_faturas_restantes: null,
    });
};

/** O teste pode ser esticado enquanto nada foi pago nem contratado, mesmo depois de terminar. */
export const podeAlterarTeste = ({
    teste_termina_em,
    periodo_termina_em,
    provedor_assinatura_id,
}: Pick<AssinaturaEmpresa, "teste_termina_em" | "periodo_termina_em" | "provedor_assinatura_id">): boolean => {
    return teste_termina_em !== null && periodo_termina_em === null && provedor_assinatura_id === null;
};

/** Assina a versão atual do plano: plano pago começa em teste, gratuito começa ativo. */
export const criar = async (transacao: Transacao, empresaId: string, planoId: string) => {
    const plano = await PlanoUtil.buscar(transacao, planoId);

    if (plano.arquivado_em) {
        throw new ErroApi(422, "Esse plano não está mais disponível. Escolha outro.");
    }

    const { dias_teste } = await ConfiguracaoUtil.buscar(transacao);
    const gratuito = plano.versao_atual.preco_centavos === 0;

    await transacao.insert(assinaturas).values({
        empresa_id: empresaId,
        plano_versao_id: plano.versao_atual.id,
        status: gratuito ? StatusAssinatura.ATIVA : StatusAssinatura.EM_TESTE,
        teste_termina_em: gratuito ? null : calcularFimTeste(new Date(), dias_teste),
    });
};

/** Muda o último dia do teste e devolve o acesso a quem já tinha passado dele; lança 422 quando não dá mais. */
export const alterarPrazoTeste = async (transacao: Transacao, empresaId: string, { ultimo_dia }: DadosPrazoTeste) => {
    const assinatura = await travar(transacao, empresaId);

    if (!assinatura) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }

    if (assinatura.teste_termina_em && assinatura.provedor_assinatura_id) {
        throw new ErroApi(422, "Este cliente já assinou, e a primeira cobrança está marcada para o fim do teste.");
    }

    if (!podeAlterarTeste(assinatura)) {
        throw new ErroApi(422, "Este cliente não está em período de teste.");
    }

    if (ultimo_dia < extrairDiaBrasilia(new Date())) {
        throw new ErroApi(422, "Escolha hoje ou uma data futura.");
    }

    const testeTerminaEm = obterFimDoDiaBrasilia(ultimo_dia);

    await atualizar(transacao, assinatura.id, {
        status: StatusAssinatura.EM_TESTE,
        teste_termina_em: testeTerminaEm,
    });

    return {
        antes: { teste_termina_em: assinatura.teste_termina_em },
        depois: { teste_termina_em: testeTerminaEm },
    };
};
