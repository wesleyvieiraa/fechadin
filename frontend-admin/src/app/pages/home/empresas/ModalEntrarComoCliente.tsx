import {
    type DadosEntradaSuporte,
    type EmpresaDetalhada,
    esquemaEntradaSuporte,
    PermissaoAdmin,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, PencilLine } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import { usePode } from "../../../queries/autenticacao.queries";
import { useEntrarComoCliente } from "../../../queries/empresa.queries";
import styles from "../../../styles/EntrarComoCliente.module.css";
import ModalAcao from "./ModalAcao";

type PropsModalEntrarComoCliente = {
    empresa: EmpresaDetalhada;
    aoFechar: () => void;
};

const MODOS = [
    {
        valor: true,
        icone: <Eye size={20} aria-hidden="true" />,
        titulo: "Só para ver",
        descricao: "Abre todas as telas, mas nada pode ser criado, alterado ou excluído.",
    },
    {
        valor: false,
        icone: <PencilLine size={20} aria-hidden="true" />,
        titulo: "Podendo alterar",
        descricao: "Faz tudo o que o dono da conta faz. Cada alteração fica registrada.",
    },
];

/** Escolhe o modo e abre a plataforma em outra aba com a sessão de suporte. */
export default function ModalEntrarComoCliente({ empresa, aoFechar }: PropsModalEntrarComoCliente) {
    const pode = usePode();
    const entrarComoCliente = useEntrarComoCliente(empresa.id);
    const podeAlterar = pode(PermissaoAdmin.CLIENTES_ENTRAR_EDITANDO);

    const formulario = useForm<DadosEntradaSuporte>({
        resolver: zodResolver(esquemaEntradaSuporte),
        defaultValues: { somente_leitura: true },
    });
    const somenteLeitura = useWatch({ control: formulario.control, name: "somente_leitura" });

    const enviar = () => {
        // A aba nasce no clique, senão o navegador bloqueia a janela aberta depois da resposta da API.
        const aba = window.open("", "_blank");

        void formulario.handleSubmit(
            (dados) => {
                entrarComoCliente.mutate(dados, {
                    onSuccess: ({ url }) => {
                        if (aba) {
                            aba.opener = null;
                            aba.location.href = url;
                        } else {
                            window.open(url, "_blank", "noopener");
                        }

                        aoFechar();
                    },
                    onError: () => aba?.close(),
                });
            },
            () => aba?.close(),
        )();
    };

    return (
        <ModalAcao
            titulo={`Entrar como ${empresa.nome}`}
            textoConfirmar="Abrir a plataforma"
            carregando={entrarComoCliente.isPending}
            erro={entrarComoCliente.error}
            aoEnviar={enviar}
            aoFechar={aoFechar}
        >
            <p className={styles.explicacao}>
                A plataforma abre em outra aba, na conta do dono, por até uma hora. A entrada fica registrada na
                auditoria com o seu nome.
            </p>

            <Controller
                control={formulario.control}
                name="somente_leitura"
                render={({ field }) => (
                    <fieldset className={styles.modos}>
                        <legend className={styles.legenda}>Como entrar</legend>
                        {MODOS.map(({ valor, icone, titulo, descricao }) => {
                            const bloqueado = !valor && !podeAlterar;

                            return (
                                <label
                                    key={titulo}
                                    className={`${styles.modo} ${field.value === valor ? styles.escolhido : ""}`}
                                    aria-disabled={bloqueado}
                                >
                                    <input
                                        type="radio"
                                        name={field.name}
                                        className={styles.radio}
                                        checked={field.value === valor}
                                        disabled={bloqueado}
                                        onChange={() => field.onChange(valor)}
                                    />
                                    <span className={styles.icone}>{icone}</span>
                                    <span className={styles.textos}>
                                        <strong>{titulo}</strong>
                                        <span>{bloqueado ? "Seu acesso não inclui este modo." : descricao}</span>
                                    </span>
                                </label>
                            );
                        })}
                    </fieldset>
                )}
            />

            {somenteLeitura ? null : (
                <Aviso variante="alerta">
                    Tudo o que você fizer vale de verdade para o cliente, inclusive enviar orçamentos.
                </Aviso>
            )}
        </ModalAcao>
    );
}
