import Link from "next/link";

import { APLICATIVO, montarMetadata, montarPerguntas, montarTrilha } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import estilosChamada from "../_componentes/Chamada.module.css";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import ListaDuvidas from "../_componentes/ListaDuvidas";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import Formatos from "../_inicio/Formatos";
import estilosComoFunciona from "./ComoFunciona.module.css";

const CAMINHO = "/como-funciona/";

const PASSOS = [
    {
        titulo: "Crie a conta e ponha a sua marca",
        texto: "Cadastro em dois minutos, com o código no seu WhatsApp. Depois, envie o logo, escolha as cores e o layout do orçamento na plataforma.",
        exemplo: "Logo, cores, forma de pagamento e validade padrão ficam salvos.",
    },
    {
        titulo: "Mande o pedido no WhatsApp",
        texto: "Fale com o número do FechaDin do seu próprio celular. Escreva, grave um áudio, mande foto, PDF ou link. Pode mandar em várias mensagens.",
        exemplo: '"Orçamento pro seu Jorge: formatar 2 computadores a 120 e instalar a impressora, 80."',
    },
    {
        titulo: "Confira o resumo",
        texto: "Em segundos chega o resumo com cliente, itens, preços e total. Se faltar um valor, ele pergunta em vez de inventar. Os totais são calculados pelo sistema.",
        exemplo: '"Posso gerar o PDF? Se quiser mudar algo, é só me falar."',
    },
    {
        titulo: "Receba o PDF e o link",
        texto: "Confirmou, chega o PDF com a sua marca e o link de aprovação. Encaminhe para o cliente pelo WhatsApp, do jeito que você já faz.",
        exemplo: 'Quer mudar algo depois? Responda "muda a impressora para 90" e sai uma versão nova.',
    },
    {
        titulo: "Seu cliente aprova",
        texto: "Ele abre o link no celular, confere os itens e aprova ali mesmo, sem criar conta. Você recebe um aviso quando ele abre e quando aprova.",
        exemplo: '"O Jorge aprovou o orçamento Nº 0123."',
    },
];

const DUVIDAS_COMO_FUNCIONA = [
    {
        pergunta: "Preciso conectar o meu WhatsApp?",
        resposta:
            "Não. Você manda mensagem do seu número para o número do FechaDin, como faria com qualquer contato. Nada é instalado no seu celular.",
    },
    {
        pergunta: "A IA pode errar o preço?",
        resposta:
            "Ela organiza o que você mandou, mas não inventa valor: se faltar um preço, pergunta. E os totais são calculados pelo sistema, não pela IA. Nada é gerado sem você conferir.",
    },
    {
        pergunta: "Posso editar o orçamento depois de pronto?",
        resposta:
            "Pode. Responda no WhatsApp o que mudar ou edite na plataforma. Cada mudança gera uma versão nova, e o link do cliente mostra a mais recente.",
    },
    {
        pergunta: "E se eu preferir fazer no computador?",
        resposta:
            "A plataforma abre no navegador e mostra histórico, clientes e a aparência do orçamento. O pedido em si é sempre pelo WhatsApp, que é mais rápido no dia a dia.",
    },
];

export const metadata = montarMetadata({
    titulo: "Como funciona o FechaDin - orçamento pelo WhatsApp em 5 passos",
    descricao:
        "Do áudio no WhatsApp ao orçamento aprovado: veja passo a passo como o FechaDin monta o PDF com a sua marca e leva o seu cliente até o sim.",
    caminho: CAMINHO,
});

export default function ComoFuncionaPage() {
    return (
        <>
            <DadosEstruturados
                blocos={[
                    APLICATIVO,
                    montarPerguntas(DUVIDAS_COMO_FUNCIONA),
                    montarTrilha([{ nome: "Como funciona", caminho: CAMINHO }]),
                ]}
            />
            <Cabecalho />
            <main>
                <Topo
                    titulo="Do áudio ao orçamento aprovado"
                    texto="Você fala do serviço como falaria com o cliente. O FechaDin organiza, calcula, monta o PDF com a sua marca e avisa quando o cliente aprovar."
                    trilha={[{ nome: "Como funciona" }]}
                >
                    <div className={styles.acoes}>
                        <Link href="/cadastro/" className={estilosChamada.chamada}>
                            Começar grátis
                        </Link>
                        <span>Sem cartão de crédito.</span>
                    </div>
                </Topo>

                <section className={styles.secao}>
                    <ol className={estilosComoFunciona.passos}>
                        {PASSOS.map(({ titulo, texto, exemplo }) => (
                            <li key={titulo}>
                                <h2>{titulo}</h2>
                                <p>{texto}</p>
                                <p className={estilosComoFunciona.exemplo}>{exemplo}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <div className={styles.faixaClara}>
                    <Formatos />
                </div>

                <section className={styles.secao}>
                    <div className={styles.cabecalhoSecao}>
                        <h2>Quer ver como fica antes?</h2>
                        <p>
                            Monte um orçamento no <Link href="/gerador-de-orcamento/">gerador grátis</Link>, sem
                            cadastro, ou baixe um dos <Link href="/modelos/">modelos de orçamento por profissão</Link>.
                        </p>
                    </div>
                </section>

                <ListaDuvidas duvidas={DUVIDAS_COMO_FUNCIONA} />
                <ChamadaFinal />
            </main>
            <Rodape />
        </>
    );
}
