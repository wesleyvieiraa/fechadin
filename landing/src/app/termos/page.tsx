import Link from "next/link";

import { RESPONSAVEL } from "../../conteudo/responsavel";
import { montarMetadata } from "../../utils/seo";
import DocumentoLegal from "../_componentes/DocumentoLegal";

export const metadata = montarMetadata({
    titulo: "Termos de uso - FechaDin",
    descricao: "As regras de uso do FechaDin.",
    caminho: "/termos/",
    indexar: false,
});

export default function TermosPage() {
    return (
        <DocumentoLegal titulo="Termos de uso" texto="O que você pode esperar do FechaDin e o que esperamos de você.">
            <h2>1. Quem somos</h2>
            <p>
                O FechaDin é oferecido por {RESPONSAVEL.nome}, pessoa física, de {RESPONSAVEL.cidade}. Contato:{" "}
                {RESPONSAVEL.email_privacidade}. Ao criar a conta, você concorda com estes termos, com a{" "}
                <Link href="/privacidade/">política de privacidade</Link>, com a{" "}
                <Link href="/cookies/">política de cookies</Link> e com o{" "}
                <Link href="/dpa/">acordo de tratamento de dados</Link>.
            </p>

            <h2>2. O que o FechaDin faz</h2>
            <p>
                Você manda pelo WhatsApp textos, áudios, fotos, documentos ou links sobre um trabalho. O sistema monta o
                orçamento com ajuda de inteligência artificial, pede a sua confirmação, gera o PDF com a sua marca e um
                link para o seu cliente ver e aprovar.
            </p>

            <h2>3. Fase de testes</h2>
            <ul>
                <li>O FechaDin está em fase de testes e o uso é gratuito. Não há cobrança durante essa fase.</li>
                <li>
                    Preços e planos mostrados no site são uma previsão. Antes de qualquer cobrança, publicamos termos
                    novos, pedimos o seu aceite e você decide se quer contratar. Nada passa a ser cobrado sozinho.
                </li>
                <li>Pode haver falhas, interrupções e mudanças. Guarde uma cópia do que for importante para você.</li>
                <li>Podemos encerrar a fase de testes ou o serviço, avisando antes para você baixar os seus dados.</li>
                <li>
                    O WhatsApp usado nos testes não é a API oficial da Meta. As mensagens podem falhar ou o número do
                    FechaDin pode ser bloqueado pelo WhatsApp.
                </li>
            </ul>

            <h2>4. Sua conta</h2>
            <ul>
                <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
                <li>O FechaDin reconhece você pelo número de WhatsApp do cadastro. Avise se perder o número.</li>
                <li>
                    Cuide da sua senha e dos códigos que receber. O que for feito na sua conta é sua responsabilidade.
                </li>
                <li>Cada plano tem limite de orçamentos, mostrado na plataforma.</li>
            </ul>

            <h2>5. O que é responsabilidade sua</h2>
            <ul>
                <li>
                    Conferir o orçamento antes de enviar. A inteligência artificial pode errar item, quantidade, preço
                    ou texto. O que vai para o seu cliente é decisão sua.
                </li>
                <li>
                    O trabalho orçado, o preço, o prazo, a entrega, a nota fiscal e o pagamento são entre você e o seu
                    cliente. O FechaDin não participa desse negócio.
                </li>
                <li>
                    Ter o direito de usar os dados do seu cliente, as fotos e os documentos que mandar. Veja o{" "}
                    <Link href="/dpa/">acordo de tratamento de dados</Link>.
                </li>
            </ul>

            <h2>6. O que não pode</h2>
            <ul>
                <li>Usar o FechaDin para atividade ilegal, golpe ou para se passar por outra pessoa ou empresa.</li>
                <li>Enviar spam, conteúdo ofensivo ou material que viole direitos de terceiros.</li>
                <li>Mandar dados sensíveis, como informações de saúde, religião, biometria ou dados de crianças.</li>
                <li>Tentar invadir, sobrecarregar ou copiar o sistema.</li>
            </ul>
            <p>Se isso acontecer, podemos suspender ou encerrar a conta.</p>

            <h2>7. O que é seu e o que é nosso</h2>
            <p>
                Os seus orçamentos, a sua marca, as suas fotos e os dados dos seus clientes continuam sendo seus. Você
                nos autoriza a usar esse conteúdo só para fazer o serviço funcionar. A marca, o site e o sistema
                FechaDin são nossos.
            </p>
            <p>A aprovação pelo link registra nome, data, hora, IP, navegador e a versão aprovada.</p>
            <p>Esse registro ajuda a comprovar o aceite, mas não é uma assinatura eletrônica certificada.</p>

            <h2>8. Encerramento</h2>
            <ul>
                <li>Você pode excluir a conta quando quiser, nos ajustes da plataforma.</li>
                <li>
                    Conta sem plano pago e sem uso por 90 dias é excluída. Avisamos por e-mail e WhatsApp pelo menos 7
                    dias antes.
                </li>
            </ul>

            <h2>9. Limites da nossa responsabilidade</h2>
            <p>
                Na fase de testes, o serviço é oferecido no estado em que está, sem garantia de disponibilidade. Na
                medida permitida pela lei, não respondemos por negócio não fechado, lucro que deixou de entrar ou erro
                em orçamento enviado sem conferência. Nada aqui retira direitos que a lei garante a você.
            </p>

            <h2>10. Mudanças e foro</h2>
            <p>
                Quando estes termos mudarem, a plataforma pede o seu aceite de novo. Vale a lei brasileira, e o foro é o
                do seu domicílio.
            </p>
        </DocumentoLegal>
    );
}
