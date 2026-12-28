import type { NomeFila } from "../enums/fila";
import type { OperacaoGateway } from "../enums/operacao-gateway";
import type { FiltroFilaFalhas, SituacaoGateway, SituacaoWebhook } from "../esquemas/sistema";
import type { PaginaResultado } from "./listagem";

/** Quantos jobs há em cada estado de uma fila. */
export type ResumoFila = {
    fila: NomeFila;
    aguardando: number;
    ativos: number;
    agendados: number;
    falhas: number;
    pausada: boolean;
};

/** Job que esgotou as tentativas e espera reprocessamento. */
export type JobFalho = {
    fila: NomeFila;
    id: string;
    nome: string;
    /** Empresa dona do job, quando os dados a trazem. */
    empresa_id: string | null;
    motivo: string;
    tentativas: number;
    criado_em: string;
    falhou_em: string | null;
    dados: Record<string, unknown>;
};

export type ListaFalhas = PaginaResultado<JobFalho> & {
    /** Quantas falhas há em cada fila, sem a busca. */
    contagens: Record<FiltroFilaFalhas, number>;
};

/**
 * `na_fila`: o job ainda vai rodar; `falhou`: o job esgotou as tentativas;
 * `sem_job`: não foi processado e não há job na fila (a falha passou do prazo de guarda).
 */
export type EstadoEventoWebhook = "processado" | "na_fila" | "falhou" | "sem_job";

export type EventoWebhook = {
    id: string;
    provedor: string;
    evento_id: string;
    /** Tipo do aviso como o provedor mandou (ex.: `PAYMENT_RECEIVED`). */
    tipo: string | null;
    estado: EstadoEventoWebhook;
    motivo_falha: string | null;
    recebido_em: string;
    processado_em: string | null;
    conteudo: unknown;
};

export type ListaWebhooks = PaginaResultado<EventoWebhook> & {
    contagens: Record<SituacaoWebhook, number>;
};

/** Chamada feita ao provedor de pagamento, ou aviso dele descartado, com os dados sensíveis ocultos. */
export type RegistroGateway = {
    id: string;
    provedor: string;
    operacao: OperacaoGateway;
    empresa_id: string | null;
    /** `null` sem empresa ou quando a conta já foi excluída. */
    empresa_nome: string | null;
    provedor_cobranca_id: string | null;
    fatura_descricao: string | null;
    metodo: string;
    caminho: string;
    /** `null` quando o provedor não respondeu. */
    status_http: number | null;
    duracao_ms: number | null;
    erro: string | null;
    enviado: unknown;
    recebido: unknown;
    criado_em: string;
};

export type ListaGateway = PaginaResultado<RegistroGateway> & {
    contagens: Record<SituacaoGateway, number>;
};
