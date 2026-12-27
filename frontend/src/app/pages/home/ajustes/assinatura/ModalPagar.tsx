import {
    type Assinatura,
    type DadosCartao,
    type Fatura,
    formatarCentavos,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { useId, useState } from "react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Carregando from "../../../../components/Carregando";
import LinkBotao from "../../../../components/LinkBotao";
import Modal from "../../../../components/Modal";
import { usePagarComCartao } from "../../../../queries/assinatura.queries";
import { useEmpresa } from "../../../../queries/empresa.queries";
import styles from "../../../../styles/ModalPagar.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import FormularioCartao from "./FormularioCartao";
import PagamentoPix from "./PagamentoPix";

const FORMAS = [
    { chave: "pix", rotulo: "Pix" },
    { chave: "cartao", rotulo: "Cartão de crédito" },
] as const;

type PropsModalPagar = { assinatura: Assinatura; fatura: Fatura; aoFechar: () => void };

/** Pix ou cartão sem sair da plataforma; o boleto continua na página do Asaas. */
export default function ModalPagar({ assinatura, fatura, aoFechar }: PropsModalPagar) {
    const idFormulario = useId();
    const pagar = usePagarComCartao();
    const consultaEmpresa = useEmpresa();
    const { cartao, documento, faturas_pendentes } = assinatura;
    const [forma, setForma] = useState<(typeof FORMAS)[number]["chave"]>(cartao ? "cartao" : "pix");
    const [outroCartao, setOutroCartao] = useState(false);

    const { id, descricao, valor_centavos, tipo, url_pagamento } = fatura;
    const valor = formatarCentavos(valor_centavos);
    const pendente = faturas_pendentes.some((aberta) => aberta.id === id && aberta.status === StatusFatura.PENDENTE);
    const emAnalise = pagar.data?.situacao === "em_analise";
    const usaSalvo = cartao !== null && !outroCartao;

    const enviar = (dados: DadosCartao | null) => pagar.mutate({ fatura_id: id, cartao: dados });
    const fechar = () => {
        if (!pagar.isPending) {
            aoFechar();
        }
    };

    if (pagar.isSuccess || !pendente) {
        return (
            <Modal
                titulo={emAnalise ? "Pagamento em análise" : "Tudo certo"}
                aoFechar={aoFechar}
                rodape={
                    <Botao data-foco-inicial onClick={aoFechar}>
                        Fechar
                    </Botao>
                }
            >
                <div className={styles.corpo}>
                    <Aviso variante={emAnalise ? "neutro" : "sucesso"}>
                        {emAnalise
                            ? "O banco ainda está conferindo a compra. Não pague de novo: a gente avisa aqui quando ela for confirmada."
                            : pagar.isSuccess
                              ? `Pagamento de ${valor} confirmado.`
                              : `${descricao}: nada mais a pagar nesta fatura.`}
                    </Aviso>
                    {pagar.data?.cartao_salvo ? (
                        <p>
                            As próximas faturas do plano saem neste cartão. Você pode trocar ou remover quando quiser.
                        </p>
                    ) : null}
                </div>
            </Modal>
        );
    }

    return (
        <Modal
            titulo={`Pagar ${valor}`}
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" disabled={pagar.isPending} onClick={fechar}>
                        Voltar
                    </Botao>
                    {forma === "pix" ? null : usaSalvo ? (
                        <Botao carregando={pagar.isPending} onClick={() => enviar(null)}>
                            Pagar {valor}
                        </Botao>
                    ) : (
                        <Botao type="submit" form={idFormulario} carregando={pagar.isPending}>
                            Pagar {valor}
                        </Botao>
                    )}
                </>
            }
        >
            <div className={styles.corpo}>
                <p>{descricao}</p>
                <div className={styles.formas} role="group" aria-label="Forma de pagamento">
                    {FORMAS.map(({ chave, rotulo }) => (
                        <button
                            key={chave}
                            type="button"
                            aria-pressed={chave === forma}
                            disabled={pagar.isPending}
                            onClick={() => setForma(chave)}
                        >
                            {rotulo}
                        </button>
                    ))}
                </div>

                {forma === "pix" ? (
                    <PagamentoPix faturaId={id} />
                ) : usaSalvo ? (
                    <div className={`${styles.salvo} ds-entrada`}>
                        <strong>{AssinaturaUtils.descreverCartao(cartao)}</strong>
                        <Botao variante="texto" disabled={pagar.isPending} onClick={() => setOutroCartao(true)}>
                            Usar outro cartão
                        </Botao>
                    </div>
                ) : consultaEmpresa.isPending ? (
                    <Carregando />
                ) : (
                    <>
                        <FormularioCartao
                            id={idFormulario}
                            valoresIniciais={AssinaturaUtils.montarCartao(documento, consultaEmpresa.data)}
                            aoEnviar={enviar}
                        />
                        {tipo === TipoFatura.ASSINATURA ? (
                            <p>
                                O cartão fica salvo para pagar as próximas faturas do plano no vencimento. Você pode
                                remover quando quiser.
                            </p>
                        ) : null}
                    </>
                )}
                {forma === "cartao" && pagar.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(pagar.error)}</Aviso>
                ) : null}

                <LinkBotao variante="texto" className={styles.boleto} urlExterna={url_pagamento}>
                    Prefiro pagar com boleto
                </LinkBotao>
            </div>
        </Modal>
    );
}
