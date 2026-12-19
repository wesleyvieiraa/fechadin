import { CircleCheck, ExternalLink, Send } from "lucide-react";
import { useState } from "react";

import Aviso from "../components/Aviso";
import Botao from "../components/Botao";
import Carregando from "../components/Carregando";
import Modal from "../components/Modal";
import {
    useConfirmarTelegram,
    useDesconectarTelegram,
    useSituacaoTelegram,
    useTestarTelegram,
    useVincularTelegram,
} from "../queries/notificacao.queries";
import styles from "../styles/AvisoAlertas.module.css";
import { alertaSucesso, confirmar } from "../utils/alerts";

/** Conecta o Telegram do administrador ao bot: abre o link, ele toca em Iniciar e a tela confirma. */
export default function ModalTelegram({ aoFechar }: { aoFechar: () => void }) {
    const { data: situacao, isPending } = useSituacaoTelegram();
    const vincular = useVincularTelegram();
    const confirmarVinculo = useConfirmarTelegram();
    const testar = useTestarTelegram();
    const desconectar = useDesconectarTelegram();
    const [naoEncontrado, setNaoEncontrado] = useState(false);

    const conferir = () => {
        confirmarVinculo.mutate(undefined, {
            onSuccess: (atualizada) => setNaoEncontrado(!atualizada.conectado),
        });
    };

    const pedirDesconexao = async () => {
        const confirmado = await confirmar({
            titulo: "Desconectar o Telegram?",
            mensagem: "Os alertas deixam de chegar no seu Telegram. O sino e os avisos do navegador continuam.",
            textoConfirmar: "Desconectar",
            destrutiva: true,
        });

        if (confirmado) {
            desconectar.mutate();
        }
    };

    const renderizarConteudo = () => {
        if (isPending || !situacao) {
            return <Carregando />;
        }

        if (!situacao.configurado) {
            return (
                <Aviso variante="alerta">
                    O bot do Telegram não está configurado no servidor. Peça para preencherem a variável
                    TELEGRAM_BOT_TOKEN da API.
                </Aviso>
            );
        }

        if (situacao.conectado) {
            return (
                <div className={styles.passos}>
                    <p className={styles.conectado}>
                        <CircleCheck size={20} aria-hidden="true" />
                        Seu Telegram está conectado. Os alertas de gasto de IA chegam lá na hora.
                    </p>

                    <div className={styles.acoesModal}>
                        <Botao
                            variante="perigo"
                            carregando={desconectar.isPending}
                            onClick={() => void pedirDesconexao()}
                        >
                            Desconectar
                        </Botao>
                        <Botao
                            variante="secundario"
                            carregando={testar.isPending}
                            onClick={() =>
                                testar.mutate(undefined, { onSuccess: () => alertaSucesso("Teste enviado.") })
                            }
                        >
                            <Send size={18} aria-hidden="true" />
                            Enviar teste
                        </Botao>
                    </div>
                </div>
            );
        }

        const link = vincular.data;

        if (!link) {
            return (
                <div className={styles.passos}>
                    <p>
                        Receba os alertas no Telegram, mesmo com o admin fechado. O bot só manda mensagens para quem tem
                        acesso aos alertas.
                    </p>

                    <div className={styles.acoesModal}>
                        <Botao carregando={vincular.isPending} onClick={() => vincular.mutate()}>
                            Conectar
                        </Botao>
                    </div>
                </div>
            );
        }

        return (
            <div className={styles.passos}>
                <ol className={styles.listaPassos}>
                    <li>
                        <a className={styles.linkTelegram} href={link.link} target="_blank" rel="noreferrer">
                            Abrir o bot no Telegram
                            <ExternalLink size={16} aria-hidden="true" />
                        </a>
                    </li>
                    <li>Toque em Iniciar na conversa com o bot.</li>
                    <li>Volte aqui e confirme.</li>
                </ol>

                <p className={styles.validade}>O link vale por {link.validade_minutos} minutos.</p>

                {naoEncontrado ? (
                    <Aviso variante="alerta">
                        Ainda não recebemos o seu Iniciar. Confira se tocou no botão e tente de novo.
                    </Aviso>
                ) : null}

                <div className={styles.acoesModal}>
                    <Botao carregando={confirmarVinculo.isPending} onClick={conferir}>
                        Já iniciei o bot
                    </Botao>
                </div>
            </div>
        );
    };

    return (
        <Modal titulo="Alertas no Telegram" aoFechar={aoFechar}>
            {renderizarConteudo()}
        </Modal>
    );
}
