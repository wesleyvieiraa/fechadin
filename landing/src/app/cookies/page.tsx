import Link from "next/link";

import { montarMetadata } from "../../utils/seo";
import BotaoPreferenciasCookies from "../_componentes/BotaoPreferenciasCookies";
import Cabecalho from "../_componentes/Cabecalho";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import estilosCookies from "./Cookies.module.css";

const ITENS = [
    {
        grupo: "Necessários",
        itens: [
            {
                nome: "fechadin-cookies",
                quem: "FechaDin",
                para: "Guardar a sua escolha sobre os cookies",
                prazo: "6 meses",
            },
            {
                nome: "fechadin-origem, fechadin-cupom e fechadin-cliques",
                quem: "FechaDin",
                para: "Lembrar de onde veio a visita (campanha, cupom e clique do anúncio) até o cadastro",
                prazo: "Até fechar a aba",
            },
            { nome: "fechadin-cadastro", quem: "FechaDin", para: "Rascunho do cadastro, sem senha", prazo: "7 dias" },
            {
                nome: "fechadin-gerador-numero",
                quem: "FechaDin",
                para: "Número do próximo orçamento do gerador grátis",
                prazo: "Até você limpar o navegador",
            },
            {
                nome: "fechadin_sessao",
                quem: "FechaDin",
                para: "Manter você conectado na plataforma",
                prazo: "30 dias",
            },
        ],
    },
    {
        grupo: "Análise",
        itens: [
            { nome: "_ga e _ga_*", quem: "Google Analytics", para: "Contar visitas e páginas vistas", prazo: "2 anos" },
        ],
    },
    {
        grupo: "Anúncios",
        itens: [
            { nome: "_gcl_au", quem: "Google Ads", para: "Saber qual anúncio trouxe a visita", prazo: "90 dias" },
            { nome: "_fbp e _fbc", quem: "Meta", para: "Saber qual anúncio trouxe a visita", prazo: "90 dias" },
        ],
    },
];

export const metadata = montarMetadata({
    titulo: "Política de cookies - FechaDin",
    descricao: "Quais cookies o site do FechaDin usa, para quê, por quanto tempo e como mudar a sua escolha.",
    caminho: "/cookies/",
    indexar: false,
});

export default function CookiesPage() {
    return (
        <>
            <Cabecalho />
            <main>
                <Topo
                    titulo="Política de cookies"
                    texto="O que guardamos no seu navegador, para quê e como mudar a sua escolha."
                    trilha={[{ nome: "Política de cookies" }]}
                />

                <section className={styles.secao}>
                    <div className={styles.texto}>
                        <p className={styles.aviso}>
                            Versão provisória, em revisão jurídica. O texto final será publicado aqui antes do
                            lançamento.
                        </p>

                        <h2>O que são cookies</h2>
                        <p>
                            Cookies e armazenamento local são pequenos arquivos que o site guarda no seu navegador. Uns
                            fazem o site funcionar; outros medem as visitas e os anúncios.
                        </p>

                        <h2>Como pedimos a sua permissão</h2>
                        <p>
                            Os necessários estão sempre ligados. Os de análise e de anúncios só são ativados depois que
                            você aceita, no aviso que aparece na primeira visita. Até lá, as ferramentas do Google e da
                            Meta nem são carregadas. A escolha vale por 6 meses.
                        </p>
                        <p className={estilosCookies.preferencias}>
                            <BotaoPreferenciasCookies />
                        </p>

                        {ITENS.map(({ grupo, itens }) => (
                            <div key={grupo} className={estilosCookies.grupo}>
                                <h2>{grupo}</h2>
                                <table>
                                    <thead>
                                        <tr>
                                            <th scope="col">Nome</th>
                                            <th scope="col">De quem</th>
                                            <th scope="col">Para quê</th>
                                            <th scope="col">Prazo</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {itens.map((item) => (
                                            <tr key={item.nome}>
                                                <td>{item.nome}</td>
                                                <td>{item.quem}</td>
                                                <td>{item.para}</td>
                                                <td>{item.prazo}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}

                        <h2>Conversões enviadas pelo nosso servidor</h2>
                        <p>
                            Se você aceitou os cookies de anúncios e cria uma conta, informamos ao Google e à Meta que o
                            cadastro (e, depois, a assinatura) aconteceu, para medir os anúncios. Seguem o identificador
                            do clique, o IP e o navegador do cadastro, e o seu e-mail e telefone em formato irreversível
                            (hash). Sem esse aceite, nada é enviado.
                        </p>

                        <h2>Como apagar</h2>
                        <p>
                            Você pode mudar a escolha a qualquer momento pelo botão acima ou pelo link
                            &quot;Preferências de cookies&quot; no rodapé, e apagar os cookies nas configurações do seu
                            navegador. Para os outros direitos sobre os seus dados, veja a{" "}
                            <Link href="/privacidade/">política de privacidade</Link>.
                        </p>
                    </div>
                </section>
            </main>
            <Rodape />
        </>
    );
}
