import { ehCelular } from "@fechadin/shared";
import { isAxiosError } from "axios";
import { MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";

import BarraAcoes from "../../../components/BarraAcoes";
import Botao from "../../../components/Botao";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import LinkBotao from "../../../components/LinkBotao";
import TopoPagina from "../../../components/TopoPagina";
import { useCliente } from "../../../queries/cliente.queries";
import styles from "../../../styles/DetalhesCliente.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { montarUrlWhatsapp } from "./ClientesUtils";
import FolhaCliente from "./FolhaCliente";
import ModalCliente from "./ModalCliente";
import ModalExcluirCliente from "./ModalExcluirCliente";
import OrcamentosCliente from "./OrcamentosCliente";

const VOLTAR = { para: "/clientes", rotulo: "Voltar para clientes" };

export default function DetalhesCliente() {
    const { clienteId = "" } = useParams();
    const navegar = useNavigate();
    const { data: cliente, isPending, error, refetch } = useCliente(clienteId);
    const [modal, setModal] = useState<"editar" | "excluir" | null>(null);

    const fecharModal = () => setModal(null);

    if (isPending) {
        return <Carregando />;
    }

    if (!cliente) {
        return (
            <div className={styles.pagina}>
                <TopoPagina titulo="Cliente" voltar={VOLTAR} />
                <ErroCarregamento
                    mensagem={isAxiosError(error) && error.response ? extrairMensagemErro(error) : undefined}
                    aoTentarNovamente={() => void refetch()}
                />
            </div>
        );
    }

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo={cliente.nome} voltar={VOLTAR}>
                <Botao variante="texto" onClick={() => setModal("editar")}>
                    <Pencil size={18} aria-hidden="true" />
                    Editar
                </Botao>
            </TopoPagina>

            <BarraAcoes className={styles.acoes}>
                <LinkBotao para={`/orcamentos/novo?cliente=${cliente.id}`}>
                    <Plus size={20} aria-hidden="true" />
                    Fazer orçamento
                </LinkBotao>
                {cliente.telefone && ehCelular(cliente.telefone) ? (
                    <LinkBotao variante="secundario" urlExterna={montarUrlWhatsapp(cliente.telefone)}>
                        <MessageCircle size={20} aria-hidden="true" />
                        Abrir WhatsApp
                    </LinkBotao>
                ) : null}
            </BarraAcoes>

            <FolhaCliente cliente={cliente} />
            <OrcamentosCliente clienteId={cliente.id} />

            <Botao variante="texto" className={styles.excluir} onClick={() => setModal("excluir")}>
                <Trash2 size={18} aria-hidden="true" />
                Excluir cliente
            </Botao>

            {modal === "editar" ? (
                <ModalCliente cliente={cliente} aoFechar={fecharModal} aoSalvar={fecharModal} />
            ) : null}
            {modal === "excluir" ? (
                <ModalExcluirCliente
                    cliente={cliente}
                    aoFechar={fecharModal}
                    aoExcluir={() => void navegar("/clientes", { replace: true })}
                />
            ) : null}
        </div>
    );
}
