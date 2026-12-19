import {
    type Cupom,
    type DadosCupom,
    esquemaCupom,
    esquemaEdicaoCupom,
    extrairDiaBrasilia,
    TipoDesconto,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoNumero from "../../../components/CampoNumero";
import CampoOpcoes from "../../../components/CampoOpcoes";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import Cartao from "../../../components/Cartao";
import { useCriarCupom, useEditarCupom } from "../../../queries/cupom.queries";
import { useListaPlanos } from "../../../queries/plano.queries";
import styles from "../../../styles/Cupons.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import * as CuponsUtils from "./CuponsUtils";

const FILTROS_PLANOS = {
    busca: "",
    page: 1,
    rows: 100,
    ordenar_por: "preco",
    direcao: "asc",
    arquivados: false,
} as const;

/** Cria um cupom ou, com `cupom`, edita prazo, limite, planos, ciclo e descrição. */
export default function FormularioCupom({ cupom }: { cupom?: Cupom }) {
    const navegar = useNavigate();
    const criarCupom = useCriarCupom();
    const editarCupom = useEditarCupom(cupom?.id ?? "");
    const { data: planos } = useListaPlanos(FILTROS_PLANOS);

    const formulario = useForm<DadosCupom>({
        resolver: zodResolver(esquemaCupom),
        defaultValues: CuponsUtils.valoresIniciais(cupom),
    });
    const tipoDesconto = useWatch({ control: formulario.control, name: "tipo_desconto" });

    const enviar = formulario.handleSubmit((dados) => {
        if (cupom) {
            // A rota de edição recebe só os campos que podem mudar.
            editarCupom.mutate(esquemaEdicaoCupom.parse(dados), { onSuccess: () => alertaSucesso("Cupom salvo.") });

            return;
        }

        criarCupom.mutate(dados, {
            onSuccess: (criado) => {
                navegar(`/cupons/${criado.id}`);
                alertaSucesso("Cupom criado.");
            },
        });
    });

    const opcoesPlanos = (planos?.data ?? []).map(({ id, nome }) => ({ valor: id, rotulo: nome }));

    return (
        <Cartao titulo={cupom ? "Condições de uso" : "Novo cupom"}>
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                {cupom ? (
                    <Aviso>
                        Código, desconto e duração não mudam depois de criado. Para mudar, desative este cupom e crie
                        outro.
                    </Aviso>
                ) : (
                    <div className={styles.campos}>
                        <CampoTexto
                            controle={formulario.control}
                            nome="codigo"
                            rotulo="Código"
                            placeholder="BEMVINDO10"
                            maxLength={30}
                            autoComplete="off"
                            textoApoio="É o que o cliente digita. Vira maiúsculas."
                        />
                        <CampoSelecao
                            controle={formulario.control}
                            nome="tipo_desconto"
                            rotulo="Tipo de desconto"
                            opcoes={CuponsUtils.OPCOES_TIPO_DESCONTO}
                        />
                        {tipoDesconto === TipoDesconto.VALOR_FIXO ? (
                            <CampoNumero
                                key="valor_fixo"
                                controle={formulario.control}
                                nome="valor_desconto"
                                rotulo="Desconto por fatura"
                                formato="moeda"
                                placeholder="R$ 0,00"
                            />
                        ) : (
                            <CampoNumero
                                key="percentual"
                                controle={formulario.control}
                                nome="valor_desconto"
                                rotulo="Desconto (%)"
                                placeholder="10"
                                textoApoio="De 1 a 100."
                            />
                        )}
                        <CampoNumero
                            controle={formulario.control}
                            nome="quantidade_faturas"
                            rotulo="Faturas com desconto"
                            textoApoio="Vazio: em todas as faturas."
                        />
                    </div>
                )}

                <div className={styles.campos}>
                    <CampoTexto
                        controle={formulario.control}
                        nome="valido_ate"
                        rotulo="Válido até (opcional)"
                        tipo="date"
                        min={extrairDiaBrasilia(new Date())}
                        textoApoio="Vazio: sem prazo. Quem já usou não perde o desconto."
                    />
                    <CampoNumero
                        controle={formulario.control}
                        nome="limite_usos"
                        rotulo="Limite de usos"
                        textoApoio="Vazio: sem limite. Cada cliente usa uma vez."
                    />
                    <CampoSelecao
                        controle={formulario.control}
                        nome="ciclo"
                        rotulo="Ciclo"
                        opcoes={CuponsUtils.OPCOES_CICLO}
                        textoVazio="Mensal e anual"
                        permitirVazio
                    />
                    <CampoTexto
                        controle={formulario.control}
                        nome="descricao"
                        rotulo="Descrição interna (opcional)"
                        placeholder="Campanha de boas-vindas"
                        maxLength={120}
                    />
                </div>

                <div>
                    <CampoOpcoes controle={formulario.control} nome="plano_ids" rotulo="Planos" opcoes={opcoesPlanos} />
                    <p className={styles.apoio}>Nenhum marcado: vale para todos os planos.</p>
                </div>

                <Aviso>
                    O desconto nunca deixa a fatura abaixo do valor mínimo do meio de pagamento. Em troca de plano, ele
                    só continua se o plano novo for aceito pelo cupom.
                </Aviso>

                <div className={styles.acoes}>
                    {cupom ? null : (
                        <Botao variante="secundario" onClick={() => navegar("/cupons")}>
                            Cancelar
                        </Botao>
                    )}
                    <Botao type="submit" carregando={criarCupom.isPending || editarCupom.isPending}>
                        {cupom ? "Salvar condições" : "Criar cupom"}
                    </Botao>
                </div>
            </form>
        </Cartao>
    );
}
