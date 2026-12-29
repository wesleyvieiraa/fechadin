import { setTimeout } from "node:timers/promises";

import { OperacaoGateway } from "@fechadin/shared";
import { z } from "zod";

import { ErroPagamento } from "./pagamentos";
import type { RegistrarChamada } from "./registro-gateway.util";

export const NOME_ASAAS = "asaas";

const TEMPO_LIMITE_MS = 15_000;
const ESPERA_NOVA_REMOCAO_MS = 3_000;

export const esquemaRegistro = z.object({ id: z.string().min(1) });

const esquemaErro = z.object({ errors: z.array(z.object({ code: z.string() })) });

/** O Asaas recusou o pedido (400), diferente de não responder. */
export class RecusaAsaas extends ErroPagamento {}

/** A chave não tem permissão para o pedido (403): nada foi feito. */
export class SemPermissaoAsaas extends ErroPagamento {}

export type Chamada = {
    operacao: OperacaoGateway;
    metodo: string;
    caminho: string;
    dados?: object;
    cobranca_id?: string;
    tempo_limite?: number;
};

/**
 * Chamadas HTTP com a chave de uma conta. O erro lançado leva só o status e os códigos do Asaas: o texto deles pode
 * repetir dado pessoal. Toda chamada passa por `registrar`, com ou sem resposta, sem esperar a gravação.
 */
export const criarClienteAsaas = ({ url, chave }: { url: string; chave: string }, registrar: RegistrarChamada) => {
    const enviar = async ({ operacao, metodo, caminho, dados, cobranca_id, tempo_limite }: Chamada) => {
        const inicio = performance.now();
        const anotar = (status: number | null, recebido: unknown, erro: string | null) => {
            const idCriado =
                operacao === OperacaoGateway.CRIAR_COBRANCA && esquemaRegistro.safeParse(recebido).data?.id;

            registrar({
                provedor: NOME_ASAAS,
                operacao,
                provedor_cobranca_id: cobranca_id ?? (idCriado || null),
                metodo,
                caminho,
                status_http: status,
                duracao_ms: Math.round(performance.now() - inicio),
                erro,
                enviado: dados,
                recebido,
            });
        };

        const resposta = await fetch(new URL(`/v3${caminho}`, url), {
            method: metodo,
            headers: { access_token: chave, "content-type": "application/json", "user-agent": "fechadin" },
            body: dados && JSON.stringify(dados),
            signal: AbortSignal.timeout(tempo_limite ?? TEMPO_LIMITE_MS),
        }).catch((erro: Error) => {
            anotar(null, null, erro.name);

            throw new ErroPagamento(`Asaas sem resposta: ${erro.name}.`);
        });

        const corpo: unknown = await resposta.json().catch(() => null);
        const codigos = esquemaErro.safeParse(corpo).data?.errors.map(({ code }) => code) ?? [];

        anotar(resposta.status, corpo, codigos.join(" ") || null);

        return { ok: resposta.ok, status: resposta.status, corpo, codigos };
    };

    const chamar = async <Saida>(esquema: z.ZodType<Saida>, chamada: Chamada): Promise<Saida> => {
        const { ok, status, corpo, codigos } = await enviar(chamada);

        if (!ok) {
            const motivo = `Asaas respondeu ${[status, ...codigos].join(" ")} em ${chamada.metodo}.`;

            if (status === 403) {
                throw new SemPermissaoAsaas(motivo);
            }

            throw status === 400 ? new RecusaAsaas(motivo) : new ErroPagamento(motivo);
        }

        const leitura = esquema.safeParse(corpo);

        if (!leitura.success) {
            throw new ErroPagamento(`Asaas respondeu ${chamada.metodo} num formato inesperado.`);
        }

        return leitura.data;
    };

    /** O que já não existe conta como removido. */
    const remover = async (chamada: Omit<Chamada, "metodo">) => {
        const apagar = () => enviar({ ...chamada, metodo: "DELETE" });
        let resposta = await apagar();

        // O Asaas pode responder 500 ao apagar o boleto que acabou de ser criado.
        if (resposta.status >= 500) {
            await setTimeout(ESPERA_NOVA_REMOCAO_MS);
            resposta = await apagar();
        }

        const { ok, status } = resposta;

        if (!ok && status !== 404) {
            const motivo = `Asaas respondeu ${status} em DELETE.`;

            throw status === 400 ? new RecusaAsaas(motivo) : new ErroPagamento(motivo);
        }
    };

    return { chamar, remover };
};
