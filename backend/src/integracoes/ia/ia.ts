import type { z } from "zod";

export type ImagemIa = { conteudo: Buffer; mime: string };

/** Texto e imagens, numeradas para o modelo na ordem da lista. */
export type EntradaIa = { texto: string; imagens?: ImagemIa[] };

export type RaciocinioIa = "none" | "low";

export type PedidoIa<Esquema extends z.ZodType> = {
    modelo: string;
    /** Parte fixa do prompt, igual em todas as chamadas da tarefa. */
    instrucoes: string;
    entrada: EntradaIa;
    esquema: Esquema;
    raciocinio: RaciocinioIa;
    maximo_tokens: number;
    tempo_limite_ms: number;
};

export type PedidoTranscricao = {
    modelo: string;
    instrucoes: string;
    audio: Buffer;
    tempo_limite_ms: number;
};

export type PedidoEmbedding = {
    modelo: string;
    textos: string[];
    dimensoes: number;
    tempo_limite_ms: number;
};

export type ConsumoIa = {
    /** Fora do cache. */
    tokens_entrada: number;
    tokens_saida: number;
    tokens_cache: number;
    tokens_escrita_cache: number;
    segundos_audio: number;
};

export type RespostaIa<Saida> = {
    saida: Saida;
    consumo: ConsumoIa;
    requisicao_id: string | null;
};

/** Os métodos lançam `ErroIa` em qualquer falha e não repetem a chamada. */
export type ProvedorIa = {
    /** Devolve a saída já validada pelo schema. */
    gerarObjeto: <Esquema extends z.ZodType>(pedido: PedidoIa<Esquema>) => Promise<RespostaIa<z.infer<Esquema>>>;
    /** Ausente no provedor que não transcreve áudio. */
    transcrever?: (pedido: PedidoTranscricao) => Promise<RespostaIa<string>>;
    /** Um vetor por texto, na mesma ordem. Ausente no provedor que não gera embeddings. */
    gerarEmbeddings?: (pedido: PedidoEmbedding) => Promise<RespostaIa<number[][]>>;
};

export const CONSUMO_ZERO: ConsumoIa = {
    tokens_entrada: 0,
    tokens_saida: 0,
    tokens_cache: 0,
    tokens_escrita_cache: 0,
    segundos_audio: 0,
};

/**
 * `temporario`: limite, falha do servidor ou demora. `formato`: saída fora do schema. `requisicao`: o provedor
 * recusou o pedido como malformado. `indisponivel`: chave, permissão, modelo inexistente ou recusa do modelo.
 */
export type TipoErroIa = "temporario" | "formato" | "requisicao" | "indisponivel";

type DetalhesErroIa = { codigo: string; consumo?: ConsumoIa; detalhe?: string };

export class ErroIa extends Error {
    readonly tipo: TipoErroIa;
    readonly codigo: string;
    readonly consumo: ConsumoIa;
    /** O que a saída tinha de errado, para o modelo corrigir; pode ter conteúdo da conversa, então não vai para o log. */
    readonly detalhe: string;

    constructor(tipo: TipoErroIa, { codigo, consumo = CONSUMO_ZERO, detalhe = "" }: DetalhesErroIa) {
        super(`IA: ${tipo} (${codigo})`);

        this.name = "ErroIa";
        this.tipo = tipo;
        this.codigo = codigo;
        this.consumo = consumo;
        this.detalhe = detalhe;
    }
}
