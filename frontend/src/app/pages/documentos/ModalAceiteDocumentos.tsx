import {
    CAMINHOS_DOCUMENTO_LEGAL,
    type DadosAceiteDocumentos,
    esquemaAceiteDocumentos,
    NOMES_DOCUMENTO_LEGAL,
    type UsuarioLogado,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink } from "lucide-react";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import Modal from "../../components/Modal";
import { useLogout } from "../../queries/autenticacao.queries";
import { useAceitarDocumentos } from "../../queries/privacidade.queries";
import AcessoExcluirConta from "../home/ajustes/AcessoExcluirConta";
import styles from "../../styles/AceiteDocumentos.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import { Constants } from "../../utils/Constants";

/** Fica aberto sobre a plataforma até a pessoa aceitar a versão nova, sair ou excluir a conta. */
export default function ModalAceiteDocumentos({ usuario }: { usuario: UsuarioLogado }) {
    const documentos = usuario.documentos_pendentes;
    const idFormulario = useId();
    const aceitarDocumentos = useAceitarDocumentos();
    const logout = useLogout();

    const formulario = useForm<DadosAceiteDocumentos>({
        resolver: zodResolver(esquemaAceiteDocumentos),
        defaultValues: { aceite: false as true },
    });
    const erroAceite = formulario.formState.errors.aceite;

    const enviar = formulario.handleSubmit((dados) => aceitarDocumentos.mutate(dados));
    const ocupado = aceitarDocumentos.isPending || logout.isPending;

    return (
        <Modal
            titulo="Atualizamos nossos documentos"
            rodape={
                <>
                    <Botao variante="secundario" disabled={ocupado} onClick={() => logout.mutate()}>
                        Sair da conta
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={aceitarDocumentos.isPending}>
                        Aceitar e continuar
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                <p>Para seguir usando o FechaDin, leia o que mudou e aceite a versão nova:</p>

                <ul className={styles.documentos}>
                    {documentos.map((documento) => (
                        <li key={documento}>
                            <a
                                href={`${Constants.urlLanding}${CAMINHOS_DOCUMENTO_LEGAL[documento]}`}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.documento}
                            >
                                {NOMES_DOCUMENTO_LEGAL[documento]}
                                <ExternalLink size={16} aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>

                <div>
                    <label className={styles.aceite}>
                        <input type="checkbox" data-foco-inicial {...formulario.register("aceite")} />
                        <span>Li e aceito {documentos.length > 1 ? "os documentos acima" : "o documento acima"}.</span>
                    </label>
                    {erroAceite ? (
                        <span className={styles.erro} role="alert">
                            {erroAceite.message}
                        </span>
                    ) : null}
                </div>

                {aceitarDocumentos.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(aceitarDocumentos.error)}</Aviso>
                ) : null}
            </form>

            <div className={styles.recusa}>
                <AcessoExcluirConta usuario={usuario} />
            </div>
        </Modal>
    );
}
