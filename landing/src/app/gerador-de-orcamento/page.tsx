import { RAMOS } from "../../conteudo/ramos";
import { URL_SITE } from "../../utils/constantes";
import { montarMetadata, montarPerguntas, montarTrilha, montarUrl } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import ListaDuvidas from "../_componentes/ListaDuvidas";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import estilosPagina from "./GeradorPagina.module.css";
import GeradorOrcamento, { type ModeloGerador } from "./GeradorOrcamento";

const CAMINHO = "/gerador-de-orcamento/";

const MODELOS: ModeloGerador[] = RAMOS.map(({ endereco, nome, itens, pagamento, observacoes }) => ({
    endereco,
    nome,
    itens,
    pagamento,
    observacoes,
}));

const APLICACAO_GERADOR = {
    "@type": "WebApplication",
    name: "Gerador de orçamento grátis",
    url: montarUrl(CAMINHO),
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "pt-BR",
    isAccessibleForFree: true,
    publisher: { "@id": `${URL_SITE}/#empresa` },
    offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
};

const COMPARACAO = [
    { gratis: "Formulário no navegador", conta: "Áudio, texto, foto, PDF ou link no WhatsApp" },
    { gratis: "PDF básico com a marca do FechaDin", conta: "PDF com o seu logo, as suas cores e o seu layout" },
    { gratis: "Você encaminha o arquivo", conta: "Link de aprovação e aviso quando o cliente abre e aprova" },
    { gratis: "Nada fica salvo", conta: "Histórico, clientes e versões de cada orçamento" },
];

const DUVIDAS_GERADOR = [
    {
        pergunta: "O gerador é grátis mesmo?",
        resposta: "É. Você monta e baixa quantos orçamentos quiser, sem cadastro e sem cartão.",
    },
    {
        pergunta: "Vocês guardam os dados que eu digito?",
        resposta:
            "Não. O PDF é montado no seu próprio navegador e nada do formulário é enviado para o FechaDin. Ao fechar a página, os dados somem.",
    },
    {
        pergunta: "Dá para pôr o meu logo?",
        resposta:
            "No gerador, não: o PDF sai com a marca do FechaDin. Com a conta grátis, o orçamento sai com o seu logo e as suas cores.",
    },
    {
        pergunta: "Funciona no celular?",
        resposta: "Funciona. O PDF é baixado no aparelho e você pode mandar pelo WhatsApp em seguida.",
    },
];

export const metadata = montarMetadata({
    titulo: "Gerador de orçamento grátis em PDF, sem cadastro - FechaDin",
    descricao:
        "Monte um orçamento profissional em PDF em poucos minutos: seus dados, itens, total e condições. Grátis, sem cadastro e sem guardar nada.",
    caminho: CAMINHO,
});

export default function GeradorPage() {
    return (
        <>
            <DadosEstruturados
                blocos={[
                    APLICACAO_GERADOR,
                    montarPerguntas(DUVIDAS_GERADOR),
                    montarTrilha([{ nome: "Gerador de orçamento grátis", caminho: CAMINHO }]),
                ]}
            />
            <Cabecalho />
            <main>
                <Topo
                    titulo="Gerador de orçamento grátis"
                    texto="Preencha, confira o total e baixe o PDF. Sem cadastro, sem cartão, e nada do que você digita sai do seu navegador."
                    trilha={[{ nome: "Gerador de orçamento grátis" }]}
                />

                <section className={estilosPagina.area}>
                    <GeradorOrcamento modelos={MODELOS} />
                </section>

                <section className={styles.faixaClara}>
                    <div className={styles.secao}>
                        <div className={styles.cabecalhoSecao}>
                            <h2>Quer o orçamento pronto pelo WhatsApp?</h2>
                            <p>O gerador resolve o de hoje. Com a conta grátis, o próximo sai de um áudio.</p>
                        </div>
                        <div className={styles.texto}>
                            <table>
                                <thead>
                                    <tr>
                                        <th scope="col">Gerador grátis</th>
                                        <th scope="col">Conta FechaDin</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {COMPARACAO.map(({ gratis, conta }) => (
                                        <tr key={gratis}>
                                            <td>{gratis}</td>
                                            <td>{conta}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                <ListaDuvidas duvidas={DUVIDAS_GERADOR} />
                <ChamadaFinal />
            </main>
            <Rodape />
        </>
    );
}
