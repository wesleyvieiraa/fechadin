import Link from "next/link";

import { RESPONSAVEL } from "../../conteudo/responsavel";
import { SUBOPERADORES } from "../../conteudo/suboperadores";
import { montarMetadata } from "../../utils/seo";
import DocumentoLegal, { TabelaDocumento } from "../_componentes/DocumentoLegal";

export const metadata = montarMetadata({
    titulo: "Acordo de tratamento de dados - FechaDin",
    descricao: "Como o FechaDin trata os dados dos seus clientes.",
    caminho: "/dpa/",
    indexar: false,
});

export default function DpaPage() {
    return (
        <DocumentoLegal
            documento="dpa"
            titulo="Acordo de tratamento de dados"
            texto="Como cuidamos dos dados dos seus clientes. Faz parte dos termos de uso."
        >
            <h2>1. Os papéis</h2>
            <p>
                Para os dados dos seus clientes, <strong>você é o controlador</strong> e o FechaDin, da{" "}
                {RESPONSAVEL.nome}, CNPJ {RESPONSAVEL.cnpj}, é o <strong>operador</strong>: tratamos os dados em seu
                nome e conforme as suas instruções, que são o uso do serviço e estes documentos.
            </p>

            <h2>2. O que é tratado</h2>
            <TabelaDocumento
                colunas={["Item", "Descrição"]}
                linhas={[
                    ["Pessoas", "Seus clientes e contatos citados no que você manda"],
                    [
                        "Dados",
                        "Nome, telefone, e-mail, documento, endereço, conteúdo de mensagens e arquivos, o registro da aprovação (nome, data, hora, IP e navegador) e, no pagamento pelo link, a forma, o valor e a situação",
                    ],
                    [
                        "Finalidade",
                        "Montar, enviar, guardar e comprovar a aprovação dos orçamentos e, se você ativar, cobrar pelo link",
                    ],
                    ["Duração", "Enquanto a conta existir, com os prazos da política de privacidade"],
                ]}
            />

            <h2>3. O que você garante</h2>
            <ul>
                <li>Ter base legal para usar os dados do seu cliente e informar isso a ele.</li>
                <li>Mandar só o necessário para o orçamento, sem dados sensíveis nem de crianças.</li>
                <li>Responder aos pedidos dos seus clientes sobre os dados deles.</li>
            </ul>

            <h2>4. O que nós fazemos</h2>
            <ul>
                <li>
                    Usar os dados só para prestar o serviço, sem vender e sem falar com o seu cliente por conta própria.
                </li>
                <li>Exigir sigilo de quem tiver acesso e separar os dados de cada conta.</li>
                <li>Manter as medidas de segurança descritas na política de privacidade.</li>
                <li>Encaminhar a você os pedidos que os seus clientes mandarem para nós e ajudar a atendê-los.</li>
                <li>
                    Avisar você sem demora sobre incidente que envolva esses dados, a tempo de cumprir o prazo de 3 dias
                    úteis da regulamentação, com o que soubermos.
                </li>
                <li>Dar as informações necessárias para você comprovar que este acordo é cumprido.</li>
            </ul>

            <h2>5. Outras empresas que participam</h2>
            <p>
                Você autoriza o uso das empresas abaixo (suboperadores). Antes de incluir ou trocar uma, avisamos. Se
                não concordar, você pode excluir a conta.
            </p>
            <TabelaDocumento
                colunas={["Empresa", "Para quê", "Onde"]}
                linhas={SUBOPERADORES.map(({ nome, para, onde }) => [nome, para, onde])}
            />
            <p>Há transferência internacional de dados para as empresas fora do Brasil.</p>
            <p>
                No pagamento pelo link, enviamos ao Asaas o nome e o CPF ou CNPJ de quem paga, para emitir a cobrança
                pela sua conta. Pelo que o Asaas trata para cumprir as obrigações dele, quem responde é ele.
            </p>

            <h2>6. No fim</h2>
            <p>
                Antes de excluir a conta, você pode baixar os dados na plataforma. Depois da exclusão, apagamos os
                dados; as cópias de segurança somem em até 14 dias. Ficam só os registros que a lei manda guardar e o
                registro das chamadas de pagamento, por 5 anos, com os dados pessoais ocultos ou mascarados.
            </p>

            <h2>Contato</h2>
            <p>
                {RESPONSAVEL.email_privacidade}. Veja também os <Link href="/termos/">termos de uso</Link> e a{" "}
                <Link href="/privacidade/">política de privacidade</Link>.
            </p>
        </DocumentoLegal>
    );
}
