import { CAMINHO_TEMPO_REAL_ADMIN, type CaixaNotificacoesAdmin, type EventosTempoRealAdmin } from "@fechadin/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";

import * as NotificacaoCrud from "../crud/notificacao.crud";
import { alertaErroApi } from "../utils/alerts";
import { chavesAtendimento } from "./atendimento.queries";
import { chavesBlog } from "./blog.queries";
import { CHAVE_PAINEL } from "./painel.queries";
import { Constants } from "../utils/Constants";

export const chavesNotificacao = {
    caixa: ["notificacoes"] as const,
    telegram: ["notificacoes", "telegram"] as const,
};

export const useCaixaNotificacoes = () =>
    useQuery({ queryKey: chavesNotificacao.caixa, queryFn: NotificacaoCrud.list });

const useAtualizarCaixa = () => {
    const queryClient = useQueryClient();

    return (caixa: CaixaNotificacoesAdmin) => queryClient.setQueryData(chavesNotificacao.caixa, caixa);
};

export const useMarcarNotificacaoLida = () => {
    return useMutation({
        mutationFn: NotificacaoCrud.marcarLida,
        onSuccess: useAtualizarCaixa(),
        onError: alertaErroApi,
    });
};

export const useMarcarTodasLidas = () => {
    return useMutation({
        mutationFn: NotificacaoCrud.marcarTodasLidas,
        onSuccess: useAtualizarCaixa(),
        onError: alertaErroApi,
    });
};

type OuvinteNotificacao = (notificacaoId: string) => void;

const ouvintesNotificacao = new Set<OuvinteNotificacao>();

/** Chama `aoReceber` a cada notificação nova, depois que a caixa foi buscada de novo. */
export const useAoReceberNotificacao = (aoReceber: OuvinteNotificacao) => {
    const referencia = useRef(aoReceber);

    useEffect(() => {
        referencia.current = aoReceber;
    }, [aoReceber]);

    useEffect(() => {
        const ouvinte: OuvinteNotificacao = (notificacaoId) => referencia.current(notificacaoId);

        ouvintesNotificacao.add(ouvinte);

        return () => {
            ouvintesNotificacao.delete(ouvinte);
        };
    }, []);
};

/** Mantém a conexão com a sala `admin` enquanto a área logada está aberta; cada aviso faz a tela buscar o dado. */
export const useTempoRealAdmin = () => {
    const queryClient = useQueryClient();

    useEffect(() => {
        const socket: Socket<EventosTempoRealAdmin> = io(Constants.urlApi, {
            path: CAMINHO_TEMPO_REAL_ADMIN,
            withCredentials: true,
        });

        // Avisos enviados enquanto não havia conexão se perdem.
        socket.on("connect", () => {
            void queryClient.invalidateQueries({ queryKey: chavesNotificacao.caixa });
            void queryClient.invalidateQueries({ queryKey: chavesAtendimento.todos });
            void queryClient.invalidateQueries({ queryKey: chavesBlog.todos });
            void queryClient.invalidateQueries({ queryKey: CHAVE_PAINEL });
        });
        socket.on("notificacao.criada", async ({ notificacao_id }) => {
            await queryClient.invalidateQueries({ queryKey: chavesNotificacao.caixa });

            for (const ouvinte of ouvintesNotificacao) {
                ouvinte(notificacao_id);
            }
        });
        socket.on("atendimento.atualizado", () => {
            void queryClient.invalidateQueries({ queryKey: chavesAtendimento.todos });
        });
        socket.on("blog.atualizado", () => void queryClient.invalidateQueries({ queryKey: chavesBlog.todos }));
        socket.on("painel.atualizado", () => void queryClient.invalidateQueries({ queryKey: CHAVE_PAINEL }));

        return () => {
            socket.disconnect();
        };
    }, [queryClient]);
};

export const useSituacaoTelegram = () => {
    return useQuery({ queryKey: chavesNotificacao.telegram, queryFn: NotificacaoCrud.getTelegram });
};

const useAtualizarTelegram = () => {
    const queryClient = useQueryClient();

    return (situacao: Awaited<ReturnType<typeof NotificacaoCrud.getTelegram>>) => {
        queryClient.setQueryData(chavesNotificacao.telegram, situacao);
    };
};

export const useVincularTelegram = () => {
    return useMutation({ mutationFn: NotificacaoCrud.vincularTelegram, onError: alertaErroApi });
};

export const useConfirmarTelegram = () => {
    return useMutation({
        mutationFn: NotificacaoCrud.confirmarTelegram,
        onSuccess: useAtualizarTelegram(),
        onError: alertaErroApi,
    });
};

export const useTestarTelegram = () => {
    return useMutation({ mutationFn: NotificacaoCrud.testarTelegram, onError: alertaErroApi });
};

export const useDesconectarTelegram = () => {
    return useMutation({
        mutationFn: NotificacaoCrud.destroyTelegram,
        onSuccess: useAtualizarTelegram(),
        onError: alertaErroApi,
    });
};
