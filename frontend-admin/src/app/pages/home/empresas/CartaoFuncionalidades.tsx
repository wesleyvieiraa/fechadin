import { type EmpresaDetalhada, NOMES_FUNCIONALIDADE, PermissaoAdmin } from "@fechadin/shared";
import { useState } from "react";

import Botao from "../../../components/Botao";
import Cartao from "../../../components/Cartao";
import ListaDados from "../../../components/ListaDados";
import { usePode } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import * as EmpresasUtils from "./EmpresasUtils";
import ModalFuncionalidades from "./ModalFuncionalidades";

/** O que o cliente tem hoje; o que difere do plano fica marcado. */
export default function CartaoFuncionalidades({ empresa }: { empresa: EmpresaDetalhada }) {
    const pode = usePode();
    const [editando, setEditando] = useState(false);
    const { assinatura, sobreposicoes } = empresa;

    const montarValor = (texto: string, mudado: boolean) => {
        return mudado ? <span className={styles.mudado}>{texto} (só para este cliente)</span> : texto;
    };

    return (
        <Cartao
            titulo="Funcionalidades"
            acoes={
                pode(PermissaoAdmin.CLIENTES_FUNCIONALIDADES) ? (
                    <Botao variante="secundario" onClick={() => setEditando(true)}>
                        Alterar
                    </Botao>
                ) : null
            }
        >
            <ListaDados
                dados={[
                    ...EmpresasUtils.CHAVES_LIMITE.map((chave) => ({
                        rotulo: NOMES_FUNCIONALIDADE[chave],
                        valor: montarValor(
                            EmpresasUtils.descreverLimite(assinatura.plano[chave]),
                            sobreposicoes.limites[chave] !== undefined,
                        ),
                    })),
                    ...EmpresasUtils.CHAVES_FUNCIONALIDADE.map((chave) => ({
                        rotulo: NOMES_FUNCIONALIDADE[chave],
                        valor: montarValor(
                            assinatura.plano.funcionalidades.includes(chave) ? "Sim" : "Não",
                            sobreposicoes.funcionalidades[chave] !== undefined,
                        ),
                    })),
                ]}
            />

            {editando ? <ModalFuncionalidades empresa={empresa} aoFechar={() => setEditando(false)} /> : null}
        </Cartao>
    );
}
