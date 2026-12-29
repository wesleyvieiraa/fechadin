import {
    calcularEtapas,
    type ConteudoOrcamento,
    type DadosPagarEtapa,
    estaFechado,
    type EtapaPagamento,
    extrairDiaBrasilia,
    formatarCentavos,
    formatarNumeroOrcamento,
    MetodoPagamento,
    type OpcaoPagamento,
    type PagamentoIniciado,
    type PagamentoOrcamento,
    type PagamentoPublico,
    ResponsavelTaxa,
    somarDias,
    StatusCobranca,
    StatusContaPagamento,
    StatusFatura,
    StatusOrcamento,
    TipoEventoOrcamento,
    VALOR_MINIMO_COBRANCA_CENTAVOS,
} from "@fechadin/shared";
import { and, asc, eq } from "drizzle-orm";
import { validate as ehUuid } from "uuid";

import { logger } from "../../config/logger";
import { redis } from "../../config/redis";
import { type Db, db, type Transacao } from "../../db/conexao";
import { cobrancas, orcamentos, orcamentoVersoes } from "../../db/schema";
import { type CobrancaSubconta, ErroRecebimento, type TarifaPagamento } from "../../integracoes/pagamentos/subcontas";
import { provedorSubcontas } from "../../integracoes/pagamentos/subcontas.fabrica";
import { ErroApi } from "../../utils/erros";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as OrcamentoEventoUtil from "../orcamentos/orcamento-evento.util";
import type { ContaPagamento } from "./conta-pagamento.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";

type Cobranca = typeof cobrancas.$inferSelect;

/** O que mudou, para avisar a empresa depois do commit. */
export type PagamentoRegistrado = { empresa_id: string; orcamento_id: string; orcamento_evento_id: string };

const DIAS_VENCIMENTO = 3;
const CACHE_TARIFAS_SEGUNDOS = 60 * 60;

const listar = (transacao: Db | Transacao, orcamentoId: string) => {
    return transacao
        .select()
        .from(cobrancas)
        .where(eq(cobrancas.orcamento_id, orcamentoId))
        .orderBy(asc(cobrancas.etapa));
};

const montarEtapas = ({ cobranca, total_centavos }: ConteudoOrcamento, registros: Cobranca[]): EtapaPagamento[] => {
    const etapas = cobranca?.etapas ?? [];
    const valores = calcularEtapas(total_centavos, etapas);

    return etapas.map(({ descricao }, i) => {
        const registro = registros.find(({ etapa }) => etapa === i + 1);

        return {
            numero: i + 1,
            descricao,
            valor_centavos: valores[i]!,
            status: registro?.status ?? null,
            metodo: registro?.metodo ?? null,
            parcelas: registro?.parcelas ?? null,
            total_cobrado_centavos: registro?.total_cobrado_centavos ?? null,
            pago_em: registro?.pago_em ?? null,
        };
    });
};

const encontrarAberta = (etapas: EtapaPagamento[]) => {
    return etapas.find(({ status }) => status === StatusCobranca.PENDENTE) ?? null;
};

/** Primeira etapa ainda não cobrada ou estornada; `null` com uma em aberto ou com tudo pago. */
const encontrarProxima = (etapas: EtapaPagamento[]) => {
    return encontrarAberta(etapas) ? null : (etapas.find(({ status }) => status !== StatusCobranca.PAGA) ?? null);
};

type OrcamentoCobrado = { id: string; empresa_id: string; status: StatusOrcamento; conteudo: ConteudoOrcamento };

/** Pagamento para a tela da empresa; `null` antes da aprovação e quando não se cobra pelo link. */
export const montarPagamento = async (orcamento: OrcamentoCobrado): Promise<PagamentoOrcamento | null> => {
    const { id, empresa_id, status, conteudo } = orcamento;

    if (!conteudo.cobranca || !estaFechado(status)) {
        return null;
    }

    const etapas = montarEtapas(conteudo, await listar(db, id));
    const proxima = encontrarProxima(etapas);

    return {
        etapas,
        proxima_etapa: proxima && (await ContaPagamentoUtil.podeCobrar(db, empresa_id)) ? proxima.numero : null,
    };
};

/** Pagamento para o link público; `null` enquanto nada foi cobrado. */
export const montarPagamentoPublico = async (orcamento: OrcamentoCobrado): Promise<PagamentoPublico | null> => {
    const { id, status, conteudo } = orcamento;
    const registros = conteudo.cobranca && estaFechado(status) ? await listar(db, id) : [];

    if (!conteudo.cobranca || registros.length === 0) {
        return null;
    }

    const etapas = montarEtapas(conteudo, registros);

    return {
        etapas,
        etapa_aberta: encontrarAberta(etapas)?.numero ?? null,
        metodos: conteudo.cobranca.metodos,
        taxa_por: conteudo.cobranca.taxa_por,
        pede_documento: !conteudo.cliente.documento,
    };
};

/**
 * Abre a próxima etapa para o cliente pagar; a estornada volta a ficar em aberto. Devolve `false` quando não há o que
 * cobrar ou a empresa não recebe pelo link. Chame com o orçamento travado.
 */
export const abrirProxima = async (
    transacao: Transacao,
    { id, empresa_id, conteudo }: Omit<OrcamentoCobrado, "status">,
): Promise<boolean> => {
    const proxima = encontrarProxima(montarEtapas(conteudo, await listar(transacao, id)));

    if (!proxima || !(await ContaPagamentoUtil.podeCobrar(transacao, empresa_id))) {
        return false;
    }

    const { comissao_link_percentual } = await ConfiguracaoUtil.buscar(transacao);
    const aberta = {
        descricao: proxima.descricao,
        valor_centavos: proxima.valor_centavos,
        comissao_percentual: comissao_link_percentual,
        status: StatusCobranca.PENDENTE,
        metodo: null,
        parcelas: null,
        total_cobrado_centavos: null,
        provedor_cobranca_id: null,
        provedor_parcelamento_id: null,
        url_pagamento: null,
        vencimento: null,
        pago_em: null,
    };

    await transacao
        .insert(cobrancas)
        .values({ empresa_id, orcamento_id: id, etapa: proxima.numero, ...aberta })
        .onConflictDoUpdate({ target: [cobrancas.orcamento_id, cobrancas.etapa], set: aberta });

    return true;
};

const JUNCAO_VERSAO_ATUAL = and(
    eq(orcamentoVersoes.orcamento_id, orcamentos.id),
    eq(orcamentoVersoes.numero, orcamentos.versao_atual),
);

const consultarOrcamento = (transacao: Db | Transacao) => {
    return transacao
        .select({
            id: orcamentos.id,
            empresa_id: orcamentos.empresa_id,
            status: orcamentos.status,
            conteudo: orcamentoVersoes.conteudo,
            hash: orcamentoVersoes.hash,
        })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL);
};

/** Cobra a próxima etapa. Lança 404 quando o orçamento é de outra empresa e 422 quando não há o que cobrar. */
export const cobrarProxima = async (transacao: Transacao, empresaId: string, orcamentoId: string) => {
    const [orcamento] = await consultarOrcamento(transacao)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))
        .for("update", { of: orcamentos });

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    if (!estaFechado(orcamento.status) || !(await abrirProxima(transacao, orcamento))) {
        throw new ErroApi(422, "Não há etapa para cobrar agora.");
    }
};

/** Cobrança em aberto do link. Lança 404 sem o orçamento e 422 quando não há o que pagar. */
const buscarAberta = async (transacao: Db | Transacao, token: string, travar: boolean) => {
    const consulta = consultarOrcamento(transacao).where(eq(orcamentoVersoes.token, token));
    const [orcamento] = travar ? await (consulta as typeof consulta).for("update", { of: orcamentos }) : await consulta;

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado. Confira o link que você recebeu.");
    }

    const registros = await listar(transacao, orcamento.id);
    const aberta = registros.find(({ status }) => status === StatusCobranca.PENDENTE);

    if (!aberta || !orcamento.conteudo.cobranca) {
        throw new ErroApi(422, "Não há pagamento em aberto neste orçamento.");
    }

    const conta = await ContaPagamentoUtil.exigir(transacao, orcamento.empresa_id);

    return { orcamento, aberta, condicoes: orcamento.conteudo.cobranca, conta };
};

/** Total que deixa `valor` líquido depois da tarifa, com o centavo quebrado para cima. */
export const repassarTarifa = (
    valorCentavos: number,
    { percentual, fixo_centavos }: Pick<TarifaPagamento, "percentual" | "fixo_centavos">,
): number => {
    return Math.ceil(((valorCentavos + fixo_centavos) * 10_000) / (10_000 - Math.round(percentual * 100)));
};

const consultasEmAndamento = new Map<string, Promise<TarifaPagamento[]>>();

const buscarTarifas = async (
    chaveCache: string,
    conta: ContaPagamento,
    metodos: MetodoPagamento[],
    parcelas: number,
): Promise<TarifaPagamento[]> => {
    const guardadas = await redis.get(chaveCache);

    if (guardadas) {
        return JSON.parse(guardadas) as TarifaPagamento[];
    }

    const tarifas = await provedorSubcontas.consultarTarifas(ContaPagamentoUtil.obterChave(conta), metodos, parcelas);

    await redis.set(chaveCache, JSON.stringify(tarifas), "EX", CACHE_TARIFAS_SEGUNDOS);

    return tarifas;
};

/** Pedidos iguais ao mesmo tempo dividem uma consulta só. */
const consultarTarifas = (
    conta: ContaPagamento,
    metodos: MetodoPagamento[],
    parcelas: number,
): Promise<TarifaPagamento[]> => {
    const chaveCache = `tarifas:${conta.id}:${[...metodos].sort().join("-")}:${parcelas}`;
    const emAndamento = consultasEmAndamento.get(chaveCache);

    if (emAndamento) {
        return emAndamento;
    }

    const consulta = buscarTarifas(chaveCache, conta, metodos, parcelas).finally(() => {
        consultasEmAndamento.delete(chaveCache);
    });

    consultasEmAndamento.set(chaveCache, consulta);

    return consulta;
};

/**
 * Deixa as tarifas no cache antes de alguém escolher como pagar, porque o provedor pode levar segundos. Não lança:
 * se falhar, a consulta acontece na hora da escolha.
 */
export const adiantarTarifas = async (filtro: { token: string } | { orcamento_id: string }) => {
    try {
        const [orcamento] = await consultarOrcamento(db).where(
            "token" in filtro ? eq(orcamentoVersoes.token, filtro.token) : eq(orcamentos.id, filtro.orcamento_id),
        );
        const condicoes = orcamento?.conteudo.cobranca;

        if (condicoes?.taxa_por !== ResponsavelTaxa.CLIENTE || orcamento!.status === StatusOrcamento.PAGO) {
            return;
        }

        const conta = await ContaPagamentoUtil.buscar(db, orcamento!.empresa_id);

        if (conta?.status === StatusContaPagamento.APROVADA) {
            await consultarTarifas(conta, condicoes.metodos, condicoes.parcelas);
        }
    } catch (erro) {
        logger.warn({ erro: (erro as Error).message }, "tarifas não adiantadas");
    }
};

type Aberta = Awaited<ReturnType<typeof buscarAberta>>;

const montarOpcoes = async ({ aberta, condicoes, conta }: Aberta): Promise<OpcaoPagamento[]> => {
    const { metodos, parcelas, taxa_por } = condicoes;
    const semTaxa = metodos.flatMap((metodo) => {
        return Array.from({ length: metodo === MetodoPagamento.CARTAO ? parcelas : 1 }, (_, i) => ({
            metodo,
            parcelas: i + 1,
            percentual: 0,
            fixo_centavos: 0,
        }));
    });
    const tarifas = taxa_por === ResponsavelTaxa.CLIENTE ? await consultarTarifas(conta, metodos, parcelas) : semTaxa;

    return tarifas
        .map((tarifa) => {
            const total = repassarTarifa(aberta.valor_centavos, tarifa);

            return {
                metodo: tarifa.metodo,
                parcelas: tarifa.parcelas,
                valor_parcela_centavos: Math.round(total / tarifa.parcelas),
                total_centavos: total,
            };
        })
        .filter((opcao) => opcao.parcelas === 1 || opcao.valor_parcela_centavos >= VALOR_MINIMO_COBRANCA_CENTAVOS);
};

/** Jeitos de pagar a etapa aberta, com o total de cada um. */
export const listarOpcoes = async (token: string): Promise<OpcaoPagamento[]> => {
    return montarOpcoes(await buscarAberta(db, token, false));
};

/** A chave Pix da conta pode não ter ficado pronta na aprovação: prepara e tenta mais uma vez. */
const buscarPix = async (chave: string, cobrancaId: string) => {
    try {
        return await provedorSubcontas.buscarPix(chave, cobrancaId);
    } catch (erro) {
        if (!(erro instanceof ErroRecebimento)) {
            throw erro;
        }

        await provedorSubcontas.prepararPix(chave);

        return provedorSubcontas.buscarPix(chave, cobrancaId);
    }
};

/**
 * Emite a cobrança da etapa aberta na forma escolhida e devolve como pagar. Escolher a mesma de novo devolve a que já
 * existe; outra cancela a anterior antes, para as duas nunca ficarem válidas juntas.
 */
export const iniciar = async (
    transacao: Transacao,
    token: string,
    dados: DadosPagarEtapa,
): Promise<{ empresa_id: string; orcamento_id: string; pagamento: PagamentoIniciado }> => {
    const encontrada = await buscarAberta(transacao, token, true);
    const { orcamento, aberta, conta } = encontrada;
    const opcoes = await montarOpcoes(encontrada);
    const opcao = opcoes.find(({ metodo, parcelas }) => metodo === dados.metodo && parcelas === dados.parcelas);

    if (!opcao) {
        throw new ErroApi(422, "Essa forma de pagamento não está disponível. Escolha outra.");
    }

    const { metodo, parcelas, total_centavos } = opcao;
    const chave = ContaPagamentoUtil.obterChave(conta);
    const hoje = extrairDiaBrasilia(new Date());
    const aproveita =
        aberta.provedor_cobranca_id !== null &&
        aberta.metodo === metodo &&
        aberta.parcelas === parcelas &&
        aberta.total_cobrado_centavos === total_centavos &&
        aberta.vencimento! >= hoje;

    const emitir = async () => {
        const { cliente, numero } = orcamento.conteudo;
        const documento = cliente.documento || dados.documento;

        if (!documento) {
            throw new ErroApi(422, "Informe o CPF ou CNPJ de quem vai pagar.");
        }

        if (aberta.provedor_cobranca_id) {
            await provedorSubcontas.cancelarCobranca(chave, {
                cobranca_id: aberta.provedor_cobranca_id,
                parcelamento_id: aberta.provedor_parcelamento_id,
            });
        }

        const clienteId =
            aberta.provedor_cliente_id ??
            (await provedorSubcontas.criarCliente(chave, { nome: cliente.nome, documento }));
        const emitida = await provedorSubcontas.criarCobranca(chave, {
            cliente_id: clienteId,
            referencia: aberta.id,
            descricao: `Orçamento ${formatarNumeroOrcamento(numero)} - ${aberta.descricao}`,
            metodo,
            parcelas,
            total_centavos,
            vencimento: somarDias(hoje, DIAS_VENCIMENTO),
            comissao_percentual: aberta.comissao_percentual,
        });

        await transacao
            .update(cobrancas)
            .set({
                metodo,
                parcelas,
                total_cobrado_centavos: total_centavos,
                provedor_cliente_id: clienteId,
                provedor_cobranca_id: emitida.id,
                provedor_parcelamento_id: emitida.parcelamento_id,
                url_pagamento: emitida.url_pagamento,
                vencimento: emitida.vencimento,
            })
            .where(eq(cobrancas.id, aberta.id));

        return { id: emitida.id, url_pagamento: emitida.url_pagamento };
    };

    const { id, url_pagamento } = aproveita
        ? { id: aberta.provedor_cobranca_id!, url_pagamento: aberta.url_pagamento! }
        : await emitir();

    return {
        empresa_id: orcamento.empresa_id,
        orcamento_id: orcamento.id,
        pagamento: {
            metodo,
            parcelas,
            total_centavos,
            pix: metodo === MetodoPagamento.PIX ? await buscarPix(chave, id) : null,
            url_pagamento,
        },
    };
};

/** Situação do orçamento conforme quantas etapas estão pagas. */
const calcularStatus = (etapas: EtapaPagamento[]): StatusOrcamento => {
    const pagas = etapas.filter(({ status }) => status === StatusCobranca.PAGA).length;

    if (pagas === 0) {
        return StatusOrcamento.APROVADO;
    }

    return pagas === etapas.length ? StatusOrcamento.PAGO : StatusOrcamento.PAGO_PARCIAL;
};

const obterNovoStatus = (atual: Cobranca, recebida: CobrancaSubconta): StatusCobranca | null => {
    const ehAMesma =
        atual.provedor_cobranca_id === recebida.id ||
        (atual.provedor_parcelamento_id !== null && atual.provedor_parcelamento_id === recebida.parcelamento_id);

    if (recebida.status === StatusFatura.PAGA) {
        const espera = atual.status === StatusCobranca.PENDENTE;

        return espera || (ehAMesma && atual.status === StatusCobranca.ESTORNADA) ? StatusCobranca.PAGA : null;
    }

    const estornou = recebida.status === StatusFatura.ESTORNADA && atual.status === StatusCobranca.PAGA;

    return estornou && ehAMesma ? StatusCobranca.ESTORNADA : null;
};

/**
 * Aplica o que o provedor informou da cobrança e muda o status do orçamento junto; devolve `null` quando não há nada
 * novo. A cobrança só é achada na conta da empresa que a emitiu.
 */
export const registrar = (
    { empresa_id }: Pick<ContaPagamento, "empresa_id">,
    recebida: CobrancaSubconta,
): Promise<PagamentoRegistrado | null> => {
    const { referencia } = recebida;

    if (!referencia || !ehUuid(referencia)) {
        return Promise.resolve(null);
    }

    return db.transaction(async (transacao) => {
        const condicao = and(eq(cobrancas.id, referencia), eq(cobrancas.empresa_id, empresa_id));
        const [encontrada] = await transacao
            .select({ orcamento_id: cobrancas.orcamento_id })
            .from(cobrancas)
            .where(condicao);

        if (!encontrada) {
            return null;
        }

        const [orcamento] = await consultarOrcamento(transacao)
            .where(eq(orcamentos.id, encontrada.orcamento_id))
            .for("update", { of: orcamentos });
        const [cobranca] = await transacao.select().from(cobrancas).where(condicao);
        const status = cobranca && obterNovoStatus(cobranca, recebida);

        if (!orcamento || !status) {
            return null;
        }

        const paga = status === StatusCobranca.PAGA;

        await transacao
            .update(cobrancas)
            .set({
                status,
                ...(paga && {
                    pago_em: recebida.pago_em ?? extrairDiaBrasilia(new Date()),
                    provedor_cobranca_id: recebida.id,
                    provedor_parcelamento_id: recebida.parcelamento_id,
                }),
            })
            .where(eq(cobrancas.id, cobranca.id));

        const etapas = montarEtapas(orcamento.conteudo, await listar(transacao, orcamento.id));

        await transacao
            .update(orcamentos)
            .set({ status: calcularStatus(etapas) })
            .where(eq(orcamentos.id, orcamento.id));

        const orcamentoEventoId = await OrcamentoEventoUtil.registrar(transacao, {
            orcamento_id: orcamento.id,
            tipo: paga ? TipoEventoOrcamento.PAGAMENTO_RECEBIDO : TipoEventoOrcamento.PAGAMENTO_ESTORNADO,
            versao_hash: orcamento.hash,
            mensagem: `${cobranca.descricao}, ${formatarCentavos(cobranca.valor_centavos)}`,
        });

        return { empresa_id, orcamento_id: orcamento.id, orcamento_evento_id: orcamentoEventoId };
    });
};

/** Consulta no provedor a cobrança do aviso e aplica o estado atual dela, não o do aviso. */
export const registrarAviso = async (conta: ContaPagamento, cobrancaId: string) => {
    return registrar(
        conta,
        await provedorSubcontas.consultarCobranca(ContaPagamentoUtil.obterChave(conta), cobrancaId),
    );
};

/** Confere agora a cobrança em aberto do orçamento, sem esperar o aviso; `null` quando nada mudou. */
const conferirAberta = async (empresaId: string, orcamentoId: string): Promise<PagamentoRegistrado | null> => {
    const registros = await listar(db, orcamentoId);
    const aberta = registros.find(
        ({ status, provedor_cobranca_id }) => status === StatusCobranca.PENDENTE && provedor_cobranca_id,
    );

    return aberta ? registrarAviso(await ContaPagamentoUtil.exigir(db, empresaId), aberta.provedor_cobranca_id!) : null;
};

/** Lança 404 quando o orçamento é de outra empresa. */
export const conferir = async (empresaId: string, orcamentoId: string) => {
    const [orcamento] = await db
        .select({ id: orcamentos.id })
        .from(orcamentos)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)));

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    return conferirAberta(empresaId, orcamentoId);
};

/** O mesmo que `conferir`, pelo link. */
export const conferirPeloLink = async (token: string) => {
    const [orcamento] = await consultarOrcamento(db).where(eq(orcamentoVersoes.token, token));

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado. Confira o link que você recebeu.");
    }

    return conferirAberta(orcamento.empresa_id, orcamento.id);
};
