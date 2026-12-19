import { APLICATIVO, montarMetadata, montarPerguntas, montarTrilha } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import ListaDuvidas from "../_componentes/ListaDuvidas";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import Planos from "../_inicio/Planos";

const CAMINHO = "/precos/";

const DUVIDAS_PRECOS = [
    {
        pergunta: "Preciso de cartão de crédito para começar?",
        resposta:
            "Não. O plano grátis não pede cartão. Você só informa um meio de pagamento quando escolhe um plano pago.",
    },
    {
        pergunta: "Posso trocar de plano depois?",
        resposta:
            "Pode, a qualquer momento, pela plataforma. Na troca para um plano maior, você paga só a diferença do período.",
    },
    {
        pergunta: "O que acontece se a minha cota do mês acabar?",
        resposta:
            "Você pode comprar um pacote extra de orçamentos ou mudar de plano. A cota volta a zero no início de cada ciclo.",
    },
    {
        pergunta: "Tem fidelidade ou multa para cancelar?",
        resposta: "Não. Você cancela pela plataforma e usa o plano até o fim do período que já pagou.",
    },
    {
        pergunta: "Quais formas de pagamento vocês aceitam?",
        resposta: "Pix, boleto e cartão de crédito.",
    },
    {
        pergunta: "O FechaDin cobra comissão sobre o que eu recebo?",
        resposta: "Não. Você paga só a mensalidade do plano. O dinheiro do seu cliente vai direto para você.",
    },
];

export const metadata = montarMetadata({
    titulo: "Preços e planos do FechaDin - comece grátis",
    descricao:
        "Planos do FechaDin para orçamentos pelo WhatsApp: comece no grátis, sem cartão, e mude quando precisar. Sem comissão sobre o que você recebe.",
    caminho: CAMINHO,
});

export default function PrecosPage() {
    return (
        <>
            <DadosEstruturados
                blocos={[
                    APLICATIVO,
                    montarPerguntas(DUVIDAS_PRECOS),
                    montarTrilha([{ nome: "Preços", caminho: CAMINHO }]),
                ]}
            />
            <Cabecalho />
            <main>
                <Topo
                    titulo="Preço claro, sem comissão"
                    texto="Comece no grátis, sem cartão. Quando o volume crescer, escolha um plano que tira a marca d'água e libera o link de aprovação."
                    trilha={[{ nome: "Preços" }]}
                />
                <Planos titulo="Escolha o seu plano" />
                <ListaDuvidas titulo="Dúvidas sobre os planos" duvidas={DUVIDAS_PRECOS} />
                <ChamadaFinal />
            </main>
            <Rodape />
        </>
    );
}
