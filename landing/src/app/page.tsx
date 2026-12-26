import { URL_SITE } from "../utils/constantes";
import { APLICATIVO, montarMetadata, montarPerguntas, ORGANIZACAO } from "../utils/seo";
import Cabecalho from "./_componentes/Cabecalho";
import ChamadaFinal from "./_componentes/ChamadaFinal";
import DadosEstruturados from "./_componentes/DadosEstruturados";
import ListaDuvidas from "./_componentes/ListaDuvidas";
import Rodape from "./_componentes/Rodape";
import Abertura from "./_inicio/Abertura";
import ComoFunciona from "./_inicio/ComoFunciona";
import ExemplosPedido from "./_inicio/ExemplosPedido";
import Fechamento from "./_inicio/Fechamento";
import Formatos from "./_inicio/Formatos";
import Planos from "./_inicio/Planos";
import { DUVIDAS } from "./_inicio/textos-duvidas";

export const metadata = montarMetadata({
    titulo: "Orçamento profissional pelo WhatsApp - FechaDin",
    descricao:
        "Mande texto, áudio, foto, PDF ou link pelo WhatsApp e receba o orçamento em PDF com a sua marca. Seu cliente aprova pelo link. Comece grátis.",
    caminho: "/",
});

const SITE = {
    "@type": "WebSite",
    "@id": `${URL_SITE}/#site`,
    name: "FechaDin",
    url: URL_SITE,
    inLanguage: "pt-BR",
    publisher: { "@id": `${URL_SITE}/#empresa` },
};

export default function InicioPage() {
    return (
        <>
            <DadosEstruturados blocos={[ORGANIZACAO, SITE, APLICATIVO, montarPerguntas(DUVIDAS)]} />
            <Cabecalho />
            <main>
                <Abertura />
                <Formatos />
                <ComoFunciona />
                <Fechamento />
                <ExemplosPedido />
                <Planos />
                <ListaDuvidas duvidas={DUVIDAS} />
                <ChamadaFinal texto="Crie a conta e mande o primeiro pedido hoje." />
            </main>
            <Rodape />
        </>
    );
}
