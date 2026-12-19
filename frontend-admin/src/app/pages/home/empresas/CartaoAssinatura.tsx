import { type EmpresaDetalhada, formatarDia, NOMES_CICLO_ASSINATURA } from "@fechadin/shared";

import Aviso from "../../../components/Aviso";
import Cartao from "../../../components/Cartao";
import ListaDados from "../../../components/ListaDados";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import AcoesAssinatura from "./AcoesAssinatura";
import * as EmpresasUtils from "./EmpresasUtils";

/** Plano, prazo e uso do cliente, com as ações que o administrador pode fazer. */
export default function CartaoAssinatura({ empresa }: { empresa: EmpresaDetalhada }) {
    const { assinatura, bloqueio_manual } = empresa;
    const { plano, ciclo, mudanca, uso, cota_extra, renova } = assinatura;
    const preco = EmpresasUtils.descreverPreco(empresa);

    return (
        <Cartao titulo="Assinatura">
            {bloqueio_manual || mudanca ? (
                <div className={styles.avisos}>
                    {bloqueio_manual ? (
                        <Aviso variante="erro">
                            Bloqueado pelo suporte: entra e vê tudo, mas não cria nem edita orçamentos.
                            {renova ? " A cobrança continua." : ""}
                        </Aviso>
                    ) : null}
                    {mudanca ? (
                        <Aviso>
                            {mudanca.vale_em
                                ? `Muda para o ${mudanca.plano_nome} ${mudanca.ciclo} depois de ${formatarDia(mudanca.vale_em)}.`
                                : `O ${mudanca.plano_nome} ${mudanca.ciclo} começa quando a fatura for paga.`}
                        </Aviso>
                    ) : null}
                </div>
            ) : null}

            <ListaDados
                dados={[
                    { rotulo: "Plano", valor: plano.nome },
                    ...(preco ? [{ rotulo: "Preço", valor: preco }] : []),
                    ...(renova ? [{ rotulo: "Cobrança", valor: NOMES_CICLO_ASSINATURA[ciclo] }] : []),
                    ...(empresa.assinatura.cupom
                        ? [
                              {
                                  rotulo: "Cupom",
                                  valor: `${empresa.assinatura.cupom.codigo}: ${empresa.assinatura.cupom.descricao}`,
                              },
                          ]
                        : []),
                    { rotulo: "Prazo", valor: EmpresasUtils.descreverPrazo(empresa) },
                    {
                        rotulo: "Orçamentos hoje",
                        valor: EmpresasUtils.descreverUso(uso.hoje, plano.orcamentos_por_dia),
                    },
                    {
                        rotulo: "Orçamentos no mês",
                        valor: EmpresasUtils.descreverUso(uso.mes, plano.orcamentos_por_mes),
                    },
                    { rotulo: "Orçamentos extras", valor: cota_extra },
                ]}
            />

            <AcoesAssinatura empresa={empresa} />
        </Cartao>
    );
}
