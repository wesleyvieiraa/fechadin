import { type DadosTemaBlog, esquemaTemaBlog, type TemaBlog } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Modal from "../../../components/Modal";
import { useSalvarTema } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import * as BlogUtils from "./BlogUtils";

type PropsModalTema = {
    /** Com ele, edita; sem ele, cria. */
    tema?: TemaBlog;
    /** Valores que já vêm preenchidos no tema novo. */
    sugestao?: Partial<DadosTemaBlog>;
    aoSalvar?: () => void;
    aoFechar: () => void;
};

export default function ModalTema({ tema, sugestao, aoSalvar, aoFechar }: PropsModalTema) {
    const salvarTema = useSalvarTema(tema?.id);
    const formulario = useForm<DadosTemaBlog>({
        resolver: zodResolver(esquemaTemaBlog),
        defaultValues: BlogUtils.valoresIniciaisTema(tema ?? sugestao),
    });
    const enviar = formulario.handleSubmit((dados) =>
        salvarTema.mutate(dados, {
            onSuccess: () => {
                aoFechar();
                aoSalvar?.();
            },
        }),
    );

    return (
        <Modal
            titulo={tema ? "Editar tema" : "Novo tema"}
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao carregando={salvarTema.isPending} onClick={() => void enviar()}>
                        {tema ? "Salvar tema" : "Incluir tema"}
                    </Botao>
                </>
            }
        >
            <div className={styles.formulario}>
                <CampoTexto
                    controle={formulario.control}
                    nome="titulo"
                    rotulo="Tema"
                    placeholder="Como cobrar visita técnica"
                    maxLength={160}
                />
                <CampoTexto
                    controle={formulario.control}
                    nome="palavra_chave"
                    rotulo="Busca no Google (opcional)"
                    placeholder="cobrar visita técnica"
                    maxLength={100}
                    textoApoio="O que a pessoa digita para chegar neste post."
                />
                <CampoSelecao
                    controle={formulario.control}
                    nome="ramo"
                    rotulo="Ramo"
                    opcoes={BlogUtils.OPCOES_RAMO}
                    textoVazio="Vale para todos"
                    permitirVazio
                />
                <CampoTextoLongo
                    controle={formulario.control}
                    nome="observacoes"
                    rotulo="O que não pode faltar (opcional)"
                    linhas={4}
                    maxLength={2000}
                />
            </div>
        </Modal>
    );
}
