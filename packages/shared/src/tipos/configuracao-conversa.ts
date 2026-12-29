import type { EtapaConfiguracao } from "../enums/etapa-configuracao";

/** Configuração inicial em andamento na conversa do WhatsApp. */
export type ConfiguracaoConversa = {
    etapa: EtapaConfiguracao;
    /** Cor tirada do logo recebido, oferecida na etapa da cor. */
    cor_sugerida: string | null;
};
