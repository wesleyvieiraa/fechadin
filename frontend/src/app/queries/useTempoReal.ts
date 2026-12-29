import { CAMINHO_TEMPO_REAL, type EventosTempoReal } from "@fechadin/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";

import { Constants } from "../utils/Constants";
import { invalidarAssinatura } from "./assinatura.queries";
import { chavesAtendimento } from "./atendimento.queries";
import { chavesCatalogo } from "./catalogo.queries";
import { chavesOrcamento } from "./orcamento.queries";
import { chavesRecebimento } from "./recebimento.queries";

/** Mantém a conexão com o servidor enquanto a área logada está aberta; cada aviso faz a tela buscar o dado de novo. */
export const useTempoReal = () => {
    const queryClient = useQueryClient();

    useEffect(() => {
        const socket: Socket<EventosTempoReal> = io(Constants.urlApi, {
            path: CAMINHO_TEMPO_REAL,
            withCredentials: true,
        });

        // Avisos enviados enquanto não havia conexão se perdem.
        socket.on("connect", () => {
            void queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos });
            void queryClient.invalidateQueries({ queryKey: chavesAtendimento.todos });
            void queryClient.invalidateQueries({ queryKey: chavesCatalogo.todos });
            void queryClient.invalidateQueries({ queryKey: chavesRecebimento.detalhe() });
            void invalidarAssinatura(queryClient);
        });
        socket.on("orcamento.gerado", ({ orcamento_id }) => {
            void queryClient.invalidateQueries({ queryKey: chavesOrcamento.detalhe(orcamento_id) });
        });

        const atualizarTudo = () => void queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos });

        socket.on("orcamento.visualizado", atualizarTudo);
        socket.on("orcamento.aprovado", atualizarTudo);
        socket.on("orcamento.alteracao_solicitada", atualizarTudo);

        const atualizarRecebimento = () => {
            void queryClient.invalidateQueries({ queryKey: chavesRecebimento.detalhe() });
            void queryClient.invalidateQueries({ queryKey: chavesRecebimento.transferencias() });
        };

        socket.on("pagamento.recebido", () => {
            atualizarTudo();
            atualizarRecebimento();
        });
        socket.on("recebimento.atualizado", atualizarRecebimento);

        socket.on("atendimento.atualizado", () => {
            void queryClient.invalidateQueries({ queryKey: chavesAtendimento.todos });
        });

        socket.on("catalogo.atualizado", () => {
            void queryClient.invalidateQueries({ queryKey: chavesCatalogo.todos });
        });

        socket.on("assinatura.atualizada", () => void invalidarAssinatura(queryClient));

        return () => {
            socket.disconnect();
        };
    }, [queryClient]);
};
