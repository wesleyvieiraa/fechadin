import Link from "next/link";

import { RESPONSAVEL } from "../../conteudo/responsavel";
import { SUBOPERADORES } from "../../conteudo/suboperadores";
import { montarMetadata } from "../../utils/seo";
import DocumentoLegal, { TabelaDocumento } from "../_componentes/DocumentoLegal";

export const metadata = montarMetadata({
    titulo: "Política de privacidade - FechaDin",
    descricao: "Como o FechaDin trata os seus dados.",
    caminho: "/privacidade/",
    indexar: false,
});

const DADOS = [
    [
        "Cadastro e conta",
        "Nome, e-mail, WhatsApp, ramo, senha (guardada de forma irreversível)",
        "Execução do contrato",
    ],
    [
        "Dados da empresa",
        "Nome, CPF ou CNPJ, endereço, contato, logo, cores e condições, quando você informa",
        "Execução do contrato",
    ],
    [
        "Uso do serviço",
        "Mensagens, áudios, fotos, documentos e links que você manda; orçamentos",
        "Execução do contrato",
    ],
    ["Registros de acesso", "IP, navegador, data e hora dos acessos", "Obrigação legal (Marco Civil da Internet)"],
    ["Segurança e erros", "Registros técnicos, sem o conteúdo das mensagens", "Legítimo interesse"],
    ["Origem da visita", "Campanha e cupom do link por onde você chegou", "Legítimo interesse"],
    ["Cookies de análise e anúncios", "Páginas vistas e identificadores de anúncio", "Consentimento"],
    ["Cobrança (quando houver)", "Documento, faturas e situação do pagamento", "Contrato e obrigação legal"],
];

const PRAZOS = [
    ["Arquivos recebidos pelo WhatsApp (áudios, fotos, documentos)", "30 dias"],
    ["Texto das conversas", "90 dias"],
    ["Orçamentos, PDFs, clientes e aprovações", "Enquanto a conta existir"],
    ["Registros de acesso", "6 meses, mesmo depois de excluída a conta"],
    ["Cópias de segurança", "14 dias"],
    ["Registros de custo da inteligência artificial", "Sem prazo, sem o conteúdo das mensagens"],
    ["Faturas e dados fiscais (quando houver cobrança)", "Pelo prazo que a lei exigir"],
];

export default function PrivacidadePage() {
    return (
        <DocumentoLegal titulo="Política de privacidade" texto="Quais dados usamos, para quê e como você decide.">
            <h2>Quem responde pelos dados</h2>
            <p>
                {RESPONSAVEL.nome}, de {RESPONSAVEL.cidade}, é o controlador dos dados de quem usa o FechaDin. O canal
                para qualquer assunto de privacidade é {RESPONSAVEL.email_privacidade}.
            </p>

            <h2>Se você é cliente de quem usa o FechaDin</h2>
            <p>
                Recebeu um orçamento feito aqui? Quem decide o que fazer com os seus dados é o prestador ou a empresa
                que mandou o orçamento. O FechaDin só guarda e processa por ordem dele, conforme o{" "}
                <Link href="/dpa/">acordo de tratamento de dados</Link>. Fale com quem enviou o orçamento. Se escrever
                para nós, encaminhamos o seu pedido.
            </p>
            <p>
                No link do orçamento, registramos quando ele é aberto e aprovado, com IP e navegador. Ao aprovar, você
                informa o seu nome, que fica guardado como prova do aceite.
            </p>

            <h2>O que coletamos</h2>
            <TabelaDocumento colunas={["Assunto", "Dados", "Base legal (LGPD)"]} linhas={DADOS} />

            <h2>Para que usamos</h2>
            <ul>
                <li>Montar, enviar e guardar os seus orçamentos.</li>
                <li>Criar a sua conta, confirmar o seu número e dar acesso.</li>
                <li>Avisar quando o cliente abre ou aprova, e sobre a sua conta.</li>
                <li>Proteger o sistema, corrigir falhas e melhorar o serviço.</li>
                <li>Medir os anúncios, só se você aceitar.</li>
            </ul>
            <p>Não vendemos dados.</p>

            <h2>Inteligência artificial</h2>
            <p>
                O que você manda para montar o orçamento é processado pela OpenAI e pela Anthropic, incluindo os dados
                do seu cliente que estiverem nas mensagens. Usamos o acesso para empresas desses fornecedores, que por
                padrão não usa o conteúdo para treinar modelos. Eles podem guardar o conteúdo por um prazo curto para
                evitar abuso. O orçamento só sai depois que você confirma.
            </p>

            <h2>Com quem compartilhamos</h2>
            <TabelaDocumento
                colunas={["Empresa", "Para quê", "Onde"]}
                linhas={SUBOPERADORES.map(({ nome, para, onde }) => [nome, para, onde])}
            />
            <p>
                Também consultamos o ViaCEP, que recebe só o CEP digitado. Google e Meta recebem dados de medição quando
                você aceita os cookies de anúncios ou de análise; veja a{" "}
                <Link href="/cookies/">política de cookies</Link>. Podemos entregar dados quando a lei ou uma ordem
                judicial exigir.
            </p>
            <p>
                Parte dessas empresas fica fora do Brasil, então há transferência internacional de dados, feita para
                executar o contrato e com as proteções previstas na LGPD.
            </p>

            <h2>Por quanto tempo guardamos</h2>
            <TabelaDocumento colunas={["O quê", "Prazo"]} linhas={PRAZOS} />
            <p>
                Ao excluir a conta, apagamos os dados e os arquivos, com as exceções da tabela. Conta sem plano pago e
                sem uso por 90 dias é excluída, com aviso pelo menos 7 dias antes.
            </p>

            <h2>Segurança</h2>
            <p>
                Conexão criptografada, arquivos privados com acesso por link temporário, senhas protegidas e separação
                entre as contas. A nossa equipe pode acessar a sua conta para dar suporte; esse acesso fica registrado.
                Se houver um incidente com risco relevante, avisamos você e a ANPD no prazo da regulamentação.
            </p>

            <h2>Seus direitos</h2>
            <p>
                Você pode pedir confirmação e acesso aos dados, correção, exclusão, portabilidade, informação sobre com
                quem compartilhamos, e retirar o consentimento. Na plataforma, o dono da conta baixa os dados e exclui a
                conta sozinho. Para o resto, escreva para {RESPONSAVEL.email_privacidade}. Você também pode reclamar à
                Autoridade Nacional de Proteção de Dados (ANPD).
            </p>

            <h2>Mudanças</h2>
            <p>Quando esta política mudar, a plataforma pede o seu aceite de novo.</p>
        </DocumentoLegal>
    );
}
