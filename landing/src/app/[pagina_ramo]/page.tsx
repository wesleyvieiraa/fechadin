import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buscarRamo, type ConteudoRamo, montarCaminhoRamo, RAMOS } from "../../conteudo/ramos";
import { APLICATIVO, montarMetadata, montarPerguntas, montarTrilha } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import estilosChamada from "../_componentes/Chamada.module.css";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import ExemploPedido from "../_componentes/ExemploPedido";
import ListaDuvidas from "../_componentes/ListaDuvidas";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import estilosRamo from "./Ramo.module.css";

type PropsPaginaRamo = { params: Promise<{ pagina_ramo: string }> };

export const dynamicParams = false;

export const generateStaticParams = () => RAMOS.map((conteudo) => ({ pagina_ramo: conteudo.endereco }));

const obterRamo = async (params: PropsPaginaRamo["params"]): Promise<ConteudoRamo> => {
    const conteudo = buscarRamo((await params).pagina_ramo);

    if (!conteudo) {
        notFound();
    }

    return conteudo;
};

export const generateMetadata = async ({ params }: PropsPaginaRamo): Promise<Metadata> => {
    const conteudo = await obterRamo(params);

    return montarMetadata({
        titulo: conteudo.titulo,
        descricao: conteudo.descricao,
        caminho: montarCaminhoRamo(conteudo),
    });
};

const PASSOS = [
    { titulo: "Mande o pedido", texto: "Texto, áudio, foto, PDF ou link, do seu WhatsApp para o número do FechaDin." },
    { titulo: "Confira o resumo", texto: "Itens, preços e total calculado. Mudou algo? Responda na conversa." },
    { titulo: "Envie e feche", texto: "PDF com a sua marca e link para o cliente aprovar pelo celular." },
];

export default async function RamoPage({ params }: PropsPaginaRamo) {
    const conteudo = await obterRamo(params);
    const caminho = montarCaminhoRamo(conteudo);
    const outrosRamos = RAMOS.filter((outro) => outro.endereco !== conteudo.endereco);

    return (
        <>
            <DadosEstruturados
                blocos={[
                    APLICATIVO,
                    montarPerguntas(conteudo.duvidas),
                    montarTrilha([{ nome: `Orçamento para ${conteudo.nome.toLowerCase()}`, caminho }]),
                ]}
            />
            <Cabecalho />
            <main>
                <section className={styles.topo}>
                    <div className={estilosRamo.abertura}>
                        <div className={estilosRamo.texto}>
                            <nav aria-label="Você está em">
                                <ol className={styles.trilha}>
                                    <li>
                                        <Link href="/">Início</Link>
                                    </li>
                                    <li>{conteudo.nome}</li>
                                </ol>
                            </nav>
                            <h1>{conteudo.chamada}</h1>
                            <p>{conteudo.abertura}</p>
                            <div className={styles.acoes}>
                                <Link href="/cadastro/" className={estilosChamada.chamada}>
                                    Começar grátis
                                </Link>
                                <span>Sem cartão de crédito.</span>
                            </div>
                        </div>

                        <ExemploPedido pedido={conteudo.pedido} itens={conteudo.itens} detalhado />
                    </div>
                </section>

                <section className={styles.secao}>
                    <div className={styles.colunas}>
                        <div className={styles.cabecalhoSecao}>
                            <h2>O que não pode faltar no orçamento de {conteudo.nome.toLowerCase()}</h2>
                            <p>
                                Orçamento claro fecha mais rápido: o cliente entende o que está pagando e não precisa
                                voltar com perguntas. O FechaDin organiza cada item do jeito abaixo.
                            </p>
                            <div className={estilosRamo.atalhos}>
                                <Link href={`/modelos/#${conteudo.endereco}`} className={styles.botaoSecundario}>
                                    Baixar modelo em PDF
                                </Link>
                                <Link
                                    href={`/gerador-de-orcamento/?modelo=${conteudo.endereco}`}
                                    className={styles.botaoSecundario}
                                >
                                    Montar no gerador grátis
                                </Link>
                            </div>
                        </div>

                        <ul className={styles.lista}>
                            {conteudo.checklist.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section className={styles.faixaClara}>
                    <div className={styles.secao}>
                        <div className={styles.cabecalhoSecao}>
                            <h2>Pronto em menos de um minuto</h2>
                            <p>
                                <Link href="/como-funciona/">Veja o passo a passo completo</Link>
                            </p>
                        </div>
                        <ol className={estilosRamo.passos}>
                            {PASSOS.map(({ titulo, texto }) => (
                                <li key={titulo}>
                                    <h3>{titulo}</h3>
                                    <p>{texto}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <ListaDuvidas duvidas={conteudo.duvidas} />

                <section className={styles.secao}>
                    <div className={styles.cabecalhoSecao}>
                        <h2>Faz outro tipo de serviço?</h2>
                        <p>
                            O FechaDin funciona para qualquer serviço que precise de orçamento. Estes são só alguns
                            exemplos.
                        </p>
                    </div>
                    <ul className={estilosRamo.outros}>
                        {outrosRamos.map((outro) => (
                            <li key={outro.endereco}>
                                <Link href={montarCaminhoRamo(outro)}>{outro.nome}</Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <ChamadaFinal />
            </main>
            <Rodape />
        </>
    );
}
