import {
    type EstadoEventoWebhook,
    FILTROS_FILA_FALHAS,
    type FiltroFilaFalhas,
    type NomeFila,
    OperacaoGateway,
    type RegistroGateway,
    SITUACOES_GATEWAY,
    SITUACOES_WEBHOOK,
    type SituacaoGateway,
    type SituacaoWebhook,
} from "@fechadin/shared";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

type PropsCarimbo = { rotulo: string; variante: "neutro" | "marca" | "sucesso" | "alerta" | "erro" };

export const DESCRICOES_FILA: Record<NomeFila, { nome: string; descricao: string }> = {
    entrada: { nome: "Entrada", descricao: "Mensagens recebidas no WhatsApp" },
    midia: { nome: "Mídia", descricao: "Leitura de áudios, fotos, PDFs e links" },
    ia: { nome: "IA", descricao: "Montagem e edição dos orçamentos" },
    pdf: { nome: "PDF", descricao: "Geração dos PDFs" },
    saida: { nome: "Saída", descricao: "Envios no WhatsApp e por e-mail" },
    pagamentos: { nome: "Pagamentos", descricao: "Avisos do Asaas e cobranças" },
    agendados: { nome: "Agendados", descricao: "Câmbio, atrasos, limpezas e expirações" },
};

export const OPCOES_FILA: OpcaoSituacao<FiltroFilaFalhas>[] = FILTROS_FILA_FALHAS.map((valor) => ({
    valor,
    rotulo: valor === "todas" ? "Todas" : DESCRICOES_FILA[valor].nome,
}));

const ROTULOS_SITUACAO_WEBHOOK: Record<SituacaoWebhook, string> = {
    todos: "Todos",
    processados: "Processados",
    nao_processados: "Não processados",
};

export const OPCOES_SITUACAO_WEBHOOK: OpcaoSituacao<SituacaoWebhook>[] = SITUACOES_WEBHOOK.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO_WEBHOOK[valor],
}));

const CARIMBOS_ESTADO_WEBHOOK: Record<EstadoEventoWebhook, PropsCarimbo> = {
    processado: { rotulo: "Processado", variante: "sucesso" },
    na_fila: { rotulo: "Na fila", variante: "neutro" },
    falhou: { rotulo: "Falhou", variante: "erro" },
    sem_job: { rotulo: "Não processado", variante: "alerta" },
};

export const obterCarimboWebhook = (estado: EstadoEventoWebhook): PropsCarimbo => CARIMBOS_ESTADO_WEBHOOK[estado];

/** Só o aviso que falhou ou ficou sem job pode voltar para a fila. */
export const podeReprocessarWebhook = (estado: EstadoEventoWebhook): boolean => {
    return estado === "falhou" || estado === "sem_job";
};

const ROTULOS_SITUACAO_GATEWAY: Record<SituacaoGateway, string> = {
    todas: "Todas",
    aceitas: "Aceitas",
    recusadas: "Recusadas",
    falhas: "Falhas",
    avisos: "Avisos descartados",
};

export const OPCOES_SITUACAO_GATEWAY: OpcaoSituacao<SituacaoGateway>[] = SITUACOES_GATEWAY.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO_GATEWAY[valor],
}));

export const ROTULOS_OPERACAO_GATEWAY: Record<OperacaoGateway, string> = {
    salvar_cliente: "Salvar cliente",
    criar_assinatura: "Criar assinatura",
    atualizar_assinatura: "Atualizar assinatura",
    cancelar_assinatura: "Cancelar assinatura",
    mudar_forma_pagamento: "Mudar forma de pagamento",
    tokenizar_cartao: "Tokenizar cartão",
    definir_cartao: "Definir cartão da assinatura",
    criar_cobranca: "Criar cobrança",
    listar_cobrancas: "Listar cobranças",
    consultar_cobranca: "Consultar cobrança",
    pagar_com_cartao: "Pagar com cartão",
    gerar_pix: "Gerar Pix",
    cancelar_cobranca: "Cancelar cobrança",
    criar_conta: "Abrir conta de recebimento",
    consultar_conta: "Consultar conta de recebimento",
    criar_chave_pix: "Criar chave Pix",
    simular_taxas: "Simular taxas",
    consultar_carteira: "Consultar carteira",
    consultar_saldo: "Consultar saldo",
    transferir: "Transferir saldo",
    consultar_transferencia: "Consultar transferência",
    receber_aviso: "Aviso descartado",
};

type ResultadoGateway = Pick<RegistroGateway, "operacao" | "status_http">;

export const obterCarimboGateway = ({ operacao, status_http }: ResultadoGateway): PropsCarimbo => {
    if (operacao === OperacaoGateway.RECEBER_AVISO) {
        return { rotulo: status_http === 401 ? "Token inválido" : "Não tratado", variante: "neutro" };
    }

    if (status_http === null) {
        return { rotulo: "Sem resposta", variante: "erro" };
    }

    if (status_http >= 500) {
        return { rotulo: "Falhou", variante: "erro" };
    }

    return status_http >= 400 ? { rotulo: "Recusada", variante: "alerta" } : { rotulo: "Aceita", variante: "sucesso" };
};

/** Código do erro ou, sem ele, o status da recusa; `null` quando o carimbo já diz tudo. */
export const obterMotivoGateway = ({
    operacao,
    status_http,
    erro,
}: ResultadoGateway & Pick<RegistroGateway, "erro">): string | null => {
    if (operacao === OperacaoGateway.RECEBER_AVISO) {
        return null;
    }

    return erro ?? (status_http !== null && status_http >= 400 ? `HTTP ${status_http}` : null);
};

/** Lê o filtro da URL; valor desconhecido volta para o primeiro da lista. */
export const lerFiltro = <Valor extends string>(valor: string | null, opcoes: readonly Valor[]): Valor => {
    return opcoes.find((opcao) => opcao === valor) ?? opcoes[0]!;
};

/** Primeira linha do motivo da falha, que costuma trazer a pilha de chamadas em seguida. */
export const resumirMotivo = (motivo: string | null): string => {
    const primeiraLinha = motivo?.split("\n")[0]?.trim();

    return primeiraLinha || "Sem motivo registrado";
};

/** Conteúdo gravado como JSON indentado, para ler no modal. */
export const formatarJson = (conteudo: unknown): string => JSON.stringify(conteudo, null, 2) ?? "-";
