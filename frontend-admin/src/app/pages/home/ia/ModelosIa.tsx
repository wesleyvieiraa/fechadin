import { type ModeloIa, NOMES_PROVEDOR_IA, NOMES_TAREFA_IA, PermissaoAdmin } from "@fechadin/shared";
import { Eye, Pencil, Plus } from "lucide-react";
import { useState } from "react";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { usePode } from "../../../queries/autenticacao.queries";
import { useModelosIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import * as IaUtils from "./IaUtils";
import ModalModeloIa from "./ModalModeloIa";

/** `null` fecha o modal; `"novo"` cadastra. */
type ModalAberto = ModeloIa | "novo" | null;

const formatarPreco = (valor: number) => (valor === 0 ? "-" : IaUtils.formatarUsd(valor));

export default function ModelosIa() {
    const pode = usePode();
    const { data: modelos, isPending, isFetching, isError, refetch } = useModelosIa();
    const [modalAberto, setModalAberto] = useState<ModalAberto>(null);

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const podeEditar = pode(PermissaoAdmin.IA_EDITAR);

    const colunas: ColunaTabela<ModeloIa>[] = [
        {
            chave: "modelo",
            titulo: "Modelo",
            renderizar: (modelo) => (
                <span className={styles.nomeModelo}>
                    <b>{modelo.modelo}</b>
                    <small>{NOMES_PROVEDOR_IA[modelo.provedor]}</small>
                </span>
            ),
        },
        {
            chave: "entrada",
            titulo: "Entrada",
            alinhamento: "direita",
            renderizar: (modelo) => <span className={styles.numero}>{formatarPreco(modelo.precos.entrada)}</span>,
        },
        {
            chave: "saida",
            titulo: "Saída",
            alinhamento: "direita",
            renderizar: (modelo) => <span className={styles.numero}>{formatarPreco(modelo.precos.saida)}</span>,
        },
        {
            chave: "cache",
            titulo: "Cache (leitura / escrita)",
            alinhamento: "direita",
            renderizar: (modelo) => (
                <span className={styles.numero}>
                    {formatarPreco(modelo.precos.cache)} / {formatarPreco(modelo.precos.escrita_cache)}
                </span>
            ),
        },
        {
            chave: "minuto",
            titulo: "Áudio (min)",
            alinhamento: "direita",
            renderizar: (modelo) => <span className={styles.numero}>{formatarPreco(modelo.precos.minuto)}</span>,
        },
        {
            chave: "tarefas",
            titulo: "Usado em",
            renderizar: (modelo) => (
                <span className={styles.textoQuebra}>
                    {modelo.tarefas.map((tarefa) => NOMES_TAREFA_IA[tarefa]).join(", ") || "Nenhuma tarefa"}
                </span>
            ),
        },
        {
            chave: "situacao",
            titulo: "Situação",
            renderizar: (modelo) =>
                modelo.ativo ? <Carimbo rotulo="Ativo" variante="sucesso" /> : <Carimbo rotulo="Inativo" />,
        },
        ...(podeEditar
            ? [
                  {
                      chave: "opcoes",
                      titulo: "Opções",
                      alinhamento: "direita" as const,
                      renderizar: (modelo: ModeloIa) => (
                          <BotaoIcone rotulo={`Editar ${modelo.modelo}`} onClick={() => setModalAberto(modelo)}>
                              <Pencil size={18} aria-hidden="true" />
                          </BotaoIcone>
                      ),
                  },
              ]
            : []),
    ];

    return (
        <>
            <Cartao semEspaco>
                <Tabela
                    legenda="Modelos de IA"
                    colunas={colunas}
                    registros={modelos ?? []}
                    chaveRegistro={(modelo) => modelo.id}
                    carregando={isPending || isFetching}
                    textoVazio="Nenhum modelo cadastrado. Rode o db:seed ou cadastre o primeiro."
                    acoesCabecalho={
                        podeEditar ? (
                            <Botao onClick={() => setModalAberto("novo")}>
                                <Plus size={18} aria-hidden="true" />
                                Novo modelo
                            </Botao>
                        ) : (
                            <span className={styles.somenteLeitura}>
                                <Eye size={16} aria-hidden="true" />
                                Somente leitura
                            </span>
                        )
                    }
                    aoAtualizar={() => void refetch()}
                />
                <p className={styles.notaTabela}>
                    Preços em US$ por 1 milhão de tokens; áudio, por minuto. Cada uso grava uma cópia dos preços, então
                    mudar aqui não altera o custo já registrado.
                </p>
            </Cartao>

            {modalAberto ? (
                <ModalModeloIa
                    modelo={modalAberto === "novo" ? undefined : modalAberto}
                    aoFechar={() => setModalAberto(null)}
                />
            ) : null}
        </>
    );
}
