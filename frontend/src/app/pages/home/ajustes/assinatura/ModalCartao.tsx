import type { Assinatura } from "@fechadin/shared";
import { useId } from "react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Carregando from "../../../../components/Carregando";
import Modal from "../../../../components/Modal";
import { useSalvarCartao } from "../../../../queries/assinatura.queries";
import { useEmpresa } from "../../../../queries/empresa.queries";
import styles from "../../../../styles/ModalPagar.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import FormularioCartao from "./FormularioCartao";

type PropsModalCartao = { assinatura: Assinatura; aoFechar: () => void };

/** Cadastra ou troca o cartão das próximas faturas, sem cobrar agora. */
export default function ModalCartao({ assinatura, aoFechar }: PropsModalCartao) {
    const idFormulario = useId();
    const salvar = useSalvarCartao();
    const consultaEmpresa = useEmpresa();

    const fechar = () => {
        if (!salvar.isPending) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo={assinatura.cartao ? "Trocar o cartão" : "Pagar sempre no cartão"}
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" disabled={salvar.isPending} onClick={fechar}>
                        Voltar
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={salvar.isPending}>
                        Salvar cartão
                    </Botao>
                </>
            }
        >
            <div className={styles.corpo}>
                <p>Nada é cobrado agora. As próximas faturas do plano saem neste cartão, no vencimento.</p>
                {consultaEmpresa.isPending ? (
                    <Carregando />
                ) : (
                    <FormularioCartao
                        id={idFormulario}
                        valoresIniciais={AssinaturaUtils.montarCartao(assinatura.documento, consultaEmpresa.data)}
                        aoEnviar={(cartao) => salvar.mutate(cartao, { onSuccess: aoFechar })}
                    />
                )}
                {salvar.isError ? <Aviso variante="erro">{extrairMensagemErro(salvar.error)}</Aviso> : null}
            </div>
        </Modal>
    );
}
