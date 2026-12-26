import { type DadosLinkPost, esquemaLinkPost } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import Modal from "../../../components/Modal";
import { usePostsNoAr } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import * as BlogUtils from "./BlogUtils";

type PropsModalLink = {
    textoSelecionado: string;
    aoEscolher: (caminho: string, rotulo: string) => void;
    aoFechar: () => void;
};

export default function ModalLink({ textoSelecionado, aoEscolher, aoFechar }: PropsModalLink) {
    const { data: posts } = usePostsNoAr();
    const formulario = useForm<DadosLinkPost>({
        resolver: zodResolver(esquemaLinkPost),
        defaultValues: { caminho: "", rotulo: textoSelecionado },
    });
    const enviar = formulario.handleSubmit(({ caminho, rotulo }) => aoEscolher(caminho, rotulo));

    return (
        <Modal
            titulo="Inserir link"
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao onClick={() => void enviar()}>Inserir link</Botao>
                </>
            }
        >
            <div className={styles.formulario}>
                <CampoSelecao
                    controle={formulario.control}
                    nome="caminho"
                    rotulo="Página do site"
                    opcoes={BlogUtils.montarOpcoesPagina(posts?.data ?? [])}
                />
                <CampoTexto
                    controle={formulario.control}
                    nome="rotulo"
                    rotulo="Texto do link"
                    textoApoio="Diga o que a pessoa encontra na página."
                    maxLength={120}
                />
            </div>
        </Modal>
    );
}
