import { calcularTotalItem, formatarCentavos } from "@fechadin/shared";
import Link from "next/link";

import { montarCaminhoRamo, RAMOS } from "../../conteudo/ramos";
import { montarMetadata, montarTrilha } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import BotaoBaixarModelo from "./BotaoBaixarModelo";
import estilosModelos from "./Modelos.module.css";

const CAMINHO = "/modelos/";

export const metadata = montarMetadata({
    titulo: "Modelos de orçamento em PDF para baixar grátis - FechaDin",
    descricao:
        "Modelos de orçamento prontos para festas, assistência técnica, eletricista, pintor e outras profissões, e um em branco que serve para qualquer serviço. Baixe grátis em PDF.",
    caminho: CAMINHO,
});

export default function ModelosPage() {
    return (
        <>
            <DadosEstruturados blocos={[montarTrilha([{ nome: "Modelos de orçamento", caminho: CAMINHO }])]} />
            <Cabecalho />
            <main>
                <Topo
                    titulo="Modelos de orçamento para baixar"
                    texto="Exemplos por profissão, com itens e total calculado, para usar como referência ou editar no gerador grátis. Não achou a sua? O modelo em branco serve para qualquer serviço."
                    trilha={[{ nome: "Modelos de orçamento" }]}
                />

                <section className={styles.secao}>
                    <ul className={styles.cartoes}>
                        <li id="em-branco" className={`${styles.cartao} ${estilosModelos.modelo}`}>
                            <h2>Modelo em branco</h2>
                            <p>
                                Campos para preencher à mão: cliente, itens, total, pagamento e espaço para a aprovação.
                            </p>
                            <div className={estilosModelos.acoes}>
                                <BotaoBaixarModelo
                                    endereco=""
                                    nomeEmpresa=""
                                    cliente=""
                                    itens={[]}
                                    pagamento=""
                                    observacoes=""
                                />
                                <Link href="/gerador-de-orcamento/">Preencher no gerador</Link>
                            </div>
                        </li>

                        {RAMOS.map((conteudo) => {
                            const totalCentavos = conteudo.itens.reduce(
                                (soma, item) => soma + calcularTotalItem(item),
                                0,
                            );

                            return (
                                <li
                                    key={conteudo.endereco}
                                    id={conteudo.endereco}
                                    className={`${styles.cartao} ${estilosModelos.modelo}`}
                                >
                                    <h2>{conteudo.nome}</h2>
                                    <p>
                                        {conteudo.itens.length} itens de exemplo, total de{" "}
                                        {formatarCentavos(totalCentavos)}.{" "}
                                        <Link href={montarCaminhoRamo(conteudo)}>O que não pode faltar</Link>
                                    </p>
                                    <div className={estilosModelos.acoes}>
                                        <BotaoBaixarModelo
                                            endereco={conteudo.endereco}
                                            nomeEmpresa={`${conteudo.nome} - sua empresa`}
                                            cliente={conteudo.cliente_exemplo}
                                            itens={conteudo.itens}
                                            pagamento={conteudo.pagamento}
                                            observacoes={conteudo.observacoes}
                                        />
                                        <Link href={`/gerador-de-orcamento/?modelo=${conteudo.endereco}`}>
                                            Editar no gerador
                                        </Link>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <ChamadaFinal
                    titulo="Cansou de preencher modelo?"
                    texto="Mande um áudio no WhatsApp e receba o orçamento pronto, com o seu logo, em menos de um minuto."
                />
            </main>
            <Rodape />
        </>
    );
}
