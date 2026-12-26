import type { CaixaNotificacoesAdmin, NotificacaoAdmin } from "@fechadin/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, CheckCheck, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import {
    chavesNotificacao,
    useCaixaNotificacoes,
    useMarcarNotificacaoLida,
    useMarcarTodasLidas,
    useAoReceberNotificacao,
} from "../queries/notificacao.queries";
import styles from "../styles/AvisoAlertas.module.css";
import * as NotificacaoNavegador from "../utils/NotificacaoNavegador";
import ModalTelegram from "./ModalTelegram";

const LIMITE_CONTADOR = 99;
const DURACAO_DESTAQUE_MS = 10_000;

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
});

/** Página que trata o assunto da notificação. */
const montarDestino = ({ dados }: NotificacaoAdmin) => {
    if (dados.atendimento_id) {
        return `/atendimentos/${dados.atendimento_id}`;
    }

    if (dados.caminho_blog) {
        return dados.caminho_blog;
    }

    return dados.empresa_id ? `/empresas/${dados.empresa_id}` : "/ia/custos";
};

/** Sino do cabeçalho: caixa de alertas compartilhada, aviso na tela e no navegador quando chega um novo. */
export default function AvisoAlertas() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const referenciaPainel = useRef<HTMLDetailsElement>(null);
    const { data: caixa } = useCaixaNotificacoes();
    const marcarLida = useMarcarNotificacaoLida();
    const marcarTodas = useMarcarTodasLidas();
    const [destaque, setDestaque] = useState<NotificacaoAdmin | null>(null);
    const [modalTelegram, setModalTelegram] = useState(false);
    const [permissaoNavegador, setPermissaoNavegador] = useState(NotificacaoNavegador.lerPermissaoNotificacao);

    const abrir = useCallback(
        (notificacao: NotificacaoAdmin) => {
            if (referenciaPainel.current) {
                referenciaPainel.current.open = false;
            }

            setDestaque(null);

            if (!notificacao.lida_em) {
                marcarLida.mutate(notificacao.id);
            }

            void navigate(montarDestino(notificacao));
        },
        [marcarLida, navigate],
    );

    const receber = useCallback(
        (notificacaoId: string) => {
            const nova = queryClient
                .getQueryData<CaixaNotificacoesAdmin>(chavesNotificacao.caixa)
                ?.notificacoes.find((notificacao) => notificacao.id === notificacaoId);

            if (!nova) {
                return;
            }

            setDestaque(nova);

            if (NotificacaoNavegador.adminForaDeVista()) {
                NotificacaoNavegador.mostrarNotificacaoNavegador({
                    titulo: nova.titulo,
                    mensagem: nova.mensagem,
                    etiqueta: nova.id,
                    aoClicar: () => abrir(nova),
                });
            }
        },
        [abrir, queryClient],
    );

    useAoReceberNotificacao(receber);

    useEffect(() => {
        if (!destaque) {
            return;
        }

        const temporizador = window.setTimeout(() => setDestaque(null), DURACAO_DESTAQUE_MS);

        return () => window.clearTimeout(temporizador);
    }, [destaque]);

    const ativarNavegador = async () => {
        setPermissaoNavegador(await NotificacaoNavegador.pedirPermissaoNotificacao());
    };

    const naoLidas = caixa?.nao_lidas ?? 0;
    const notificacoes = caixa?.notificacoes ?? [];
    const rotuloSino = naoLidas > 0 ? `Alertas, ${naoLidas} não lido(s)` : "Alertas";

    return (
        <>
            <details ref={referenciaPainel} className={styles.alertas}>
                <summary className={styles.sino} aria-label={rotuloSino} title="Alertas">
                    {naoLidas > 0 ? <BellRing size={20} aria-hidden="true" /> : <Bell size={20} aria-hidden="true" />}
                    {naoLidas > 0 ? (
                        <span className={styles.contador} aria-hidden="true">
                            {naoLidas > LIMITE_CONTADOR ? `${LIMITE_CONTADOR}+` : naoLidas}
                        </span>
                    ) : null}
                </summary>

                <div className={styles.painel}>
                    <div className={styles.topoPainel}>
                        <strong>Alertas</strong>
                        <button
                            type="button"
                            className={styles.acaoTexto}
                            disabled={naoLidas === 0 || marcarTodas.isPending}
                            onClick={() => marcarTodas.mutate()}
                        >
                            <CheckCheck size={16} aria-hidden="true" />
                            Marcar todos como lidos
                        </button>
                    </div>

                    {notificacoes.length === 0 ? (
                        <p className={styles.vazio}>
                            Nenhum alerta por enquanto. Mensagem de cliente, gasto de IA fora do normal e novidades do
                            blog aparecem aqui.
                        </p>
                    ) : (
                        <ul className={styles.lista}>
                            {notificacoes.map((notificacao) => (
                                <li key={notificacao.id}>
                                    <button
                                        type="button"
                                        className={styles.item}
                                        data-nao-lida={!notificacao.lida_em || undefined}
                                        onClick={() => abrir(notificacao)}
                                    >
                                        <span className={styles.tituloItem}>{notificacao.titulo}</span>
                                        <span className={styles.mensagemItem}>{notificacao.mensagem}</span>
                                        <time className={styles.dataItem} dateTime={notificacao.criado_em}>
                                            {FORMATO_DATA.format(new Date(notificacao.criado_em))}
                                        </time>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className={styles.rodapePainel}>
                        {permissaoNavegador === "default" ? (
                            <button type="button" className={styles.acaoTexto} onClick={() => void ativarNavegador()}>
                                <BellRing size={16} aria-hidden="true" />
                                Ativar avisos do navegador
                            </button>
                        ) : null}
                        {permissaoNavegador === "denied" ? (
                            <p className={styles.nota}>
                                Os avisos do navegador estão bloqueados. Libere nas permissões do site para recebê-los.
                            </p>
                        ) : null}
                        <button
                            type="button"
                            className={styles.acaoTexto}
                            onClick={() => {
                                if (referenciaPainel.current) {
                                    referenciaPainel.current.open = false;
                                }

                                setModalTelegram(true);
                            }}
                        >
                            <Send size={16} aria-hidden="true" />
                            Configurar Telegram
                        </button>
                    </div>
                </div>
            </details>

            {destaque ? (
                <div className={styles.destaque} role="status">
                    <button type="button" className={styles.corpoDestaque} onClick={() => abrir(destaque)}>
                        <BellRing size={20} aria-hidden="true" />
                        <span>
                            <strong>{destaque.titulo}</strong>
                            <span>{destaque.mensagem}</span>
                        </span>
                    </button>
                    <button
                        type="button"
                        className={styles.fecharDestaque}
                        aria-label="Fechar aviso"
                        onClick={() => setDestaque(null)}
                    >
                        <X size={16} aria-hidden="true" />
                    </button>
                </div>
            ) : null}

            {modalTelegram ? <ModalTelegram aoFechar={() => setModalTelegram(false)} /> : null}
        </>
    );
}
