import {
    aplicarMascaraDocumento,
    type Assinatura,
    calcularPrecoCiclo,
    type CicloAssinatura,
    type DadosContratacao,
    esquemaContratacao,
    formatarCentavos,
    formatarDia,
    normalizarCodigoCupom,
    type PlanoPublico,
    StatusAssinatura,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import CampoTexto from "../../../../components/CampoTexto";
import Modal from "../../../../components/Modal";
import { useConsultarCupom, useContratarPlano } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ModalAssinatura.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import EscolhaEnderecoCobranca from "./EscolhaEnderecoCobranca";

type PropsModalContratar = {
    assinatura: Assinatura;
    plano: PlanoPublico;
    ciclo: CicloAssinatura;
    aoFechar: () => void;
};

export default function ModalContratar({ assinatura, plano, ciclo, aoFechar }: PropsModalContratar) {
    const idFormulario = useId();
    const contratar = useContratarPlano();
    const consultarCupom = useConsultarCupom();
    const { status, acesso_ate, documento, cupom, cupom_sugerido } = assinatura;
    const [comCupom, setComCupom] = useState(Boolean(cupom_sugerido));
    const emTeste = status === StatusAssinatura.EM_TESTE && acesso_ate && new Date(acesso_ate) > new Date();

    const formulario = useForm<DadosContratacao>({
        resolver: zodResolver(esquemaContratacao),
        defaultValues: {
            plano_id: plano.id,
            ciclo,
            documento: aplicarMascaraDocumento(documento ?? ""),
            ...AssinaturaUtils.montarCamposEndereco(assinatura.endereco_cobranca),
            cupom: cupom_sugerido ?? "",
        },
    });
    const codigoDigitado = normalizarCodigoCupom(useWatch({ control: formulario.control, name: "cupom" }) ?? "");
    const previa = consultarCupom.data?.codigo === codigoDigitado ? consultarCupom.data : null;
    const consultar = consultarCupom.mutate;

    // O cupom que veio do link do cadastro já abre com o desconto calculado.
    useEffect(() => {
        if (cupom_sugerido) {
            consultar({ plano_id: plano.id, ciclo, codigo: cupom_sugerido });
        }
    }, [consultar, cupom_sugerido, plano.id, ciclo]);

    const aplicarCupom = () => {
        if (codigoDigitado) {
            consultar({ plano_id: plano.id, ciclo, codigo: codigoDigitado });
        }
    };

    const concluir = () => {
        aoFechar();
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const enviar = formulario.handleSubmit((dados) => contratar.mutate(dados, { onSuccess: concluir }));

    const fechar = () => {
        if (!contratar.isPending) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo={`Assinar o ${plano.nome}`}
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" disabled={contratar.isPending} onClick={fechar}>
                        Voltar
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={contratar.isPending}>
                        {emTeste ? "Assinar" : "Assinar e ver a fatura"}
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.corpo} onSubmit={(evento) => void enviar(evento)} noValidate>
                <p className={styles.valor}>
                    {previa ? (
                        <>
                            <s className={styles.valorCheio}>{formatarCentavos(previa.valor_cheio_centavos)}</s>{" "}
                            <strong>{formatarCentavos(previa.valor_centavos)}</strong>
                        </>
                    ) : (
                        <strong>{formatarCentavos(calcularPrecoCiclo(plano.preco_centavos, ciclo))}</strong>
                    )}{" "}
                    {AssinaturaUtils.SUFIXO_CICLO[ciclo]}
                </p>
                <p>
                    {emTeste
                        ? `Seu teste continua até ${formatarDia(acesso_ate)}. A primeira fatura vence no dia seguinte.`
                        : "A fatura sai agora, com Pix, cartão ou boleto. O plano começa quando o pagamento cair."}
                </p>
                <CampoTexto
                    controle={formulario.control}
                    nome="documento"
                    rotulo="CPF ou CNPJ de quem paga"
                    textoApoio="O documento e o endereço são só para a cobrança. Não aparecem nos seus orçamentos."
                    formatar={aplicarMascaraDocumento}
                    inputMode="numeric"
                    autoComplete="off"
                />
                <FormProvider {...formulario}>
                    <EscolhaEnderecoCobranca assinatura={assinatura} />
                </FormProvider>
                {cupom ? (
                    <Aviso variante="sucesso">
                        Seu cupom {cupom.codigo} continua valendo: {cupom.descricao}, se ele aceitar este plano.
                    </Aviso>
                ) : comCupom ? (
                    <div className={styles.cupom}>
                        <div className={styles.linhaCupom}>
                            <CampoTexto
                                controle={formulario.control}
                                nome="cupom"
                                rotulo="Cupom de desconto"
                                formatar={(texto) => texto.toUpperCase()}
                                maxLength={30}
                                autoComplete="off"
                            />
                            <Botao
                                variante="secundario"
                                carregando={consultarCupom.isPending}
                                disabled={!codigoDigitado}
                                onClick={aplicarCupom}
                            >
                                Aplicar
                            </Botao>
                        </div>
                        {previa ? <Aviso variante="sucesso">Cupom aplicado: {previa.descricao}.</Aviso> : null}
                        {consultarCupom.isError && !previa ? (
                            <Aviso variante="erro">{extrairMensagemErro(consultarCupom.error)}</Aviso>
                        ) : null}
                    </div>
                ) : (
                    <Botao variante="texto" className={styles.abrirCupom} onClick={() => setComCupom(true)}>
                        Tenho um cupom de desconto
                    </Botao>
                )}
                {contratar.isError ? <Aviso variante="erro">{extrairMensagemErro(contratar.error)}</Aviso> : null}
            </form>
        </Modal>
    );
}
