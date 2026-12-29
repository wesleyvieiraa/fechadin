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
        <DocumentoLegal
            documento="termos"
            titulo="Termos de uso"
            texto="O que você pode esperar do FechaDin e o que esperamos de você."
        >
            <h2>1. Quem somos</h2>
            <p>
                O FechaDin é oferecido por {RESPONSAVEL.nome}, CNPJ {RESPONSAVEL.cnpj}, com sede na{" "}
                {RESPONSAVEL.endereco}. Contato: {RESPONSAVEL.email_privacidade}. Ao criar a conta, você concorda com
                estes termos, com a <Link href="/privacidade/">política de privacidade</Link>, com a{" "}
                <Link href="/cookies/">política de cookies</Link> e com o{" "}
                <Link href="/dpa/">acordo de tratamento de dados</Link>.
            </p>

            <h2>2. O que o FechaDin faz</h2>
            <p>
                Você manda pelo WhatsApp textos, áudios, fotos, documentos ou links sobre um trabalho. O sistema monta o
                orçamento com ajuda de inteligência artificial, pede a sua confirmação, gera o PDF com a sua marca e um
                link para o seu cliente ver e aprovar.
            </p>
            <p>
                Conforme o plano, você também guarda os seus preços num catálogo e recebe dos seus clientes pelo link do
                orçamento. O que está marcado como &quot;em breve&quot; no site ainda não faz parte do serviço.
            </p>
            <p>
                O serviço depende de outras empresas, como a Meta, dona do WhatsApp, e o Asaas, que processa os
                pagamentos. Falhas ou mudanças delas podem afetar o FechaDin.
            </p>

            <h2>3. Sua conta</h2>
            <ul>
                <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
                <li>O FechaDin reconhece você pelo número de WhatsApp do cadastro. Avise se perder o número.</li>
                <li>
                    Cuide da sua senha e dos códigos que receber. O que for feito na sua conta é sua responsabilidade.
                </li>
                <li>Cada plano tem limite de orçamentos, mostrado na plataforma.</li>
            </ul>

            <h2>4. Planos e pagamento</h2>
            <ul>
                <li>
                    Há um plano grátis e planos pagos, por mês ou por ano. O preço e o que cada um inclui aparecem antes
                    de você contratar.
                </li>
                <li>
                    Os planos pagos podem ter um período de teste, com a duração mostrada no cadastro. Se você não
                    contratar, nada é cobrado, e para continuar criando orçamentos você escolhe um plano, inclusive o
                    grátis. Se contratar durante o teste, a primeira fatura vence no dia seguinte ao fim dele.
                </li>
                <li>
                    A assinatura renova sozinha a cada mês ou ano, até você cancelar. O pagamento é por Pix, boleto ou
                    cartão de crédito, processado pelo Asaas.
                </li>
                <li>
                    O cartão usado numa fatura do plano fica salvo e paga as próximas no vencimento. Você pode trocar ou
                    remover o cartão na plataforma.
                </li>
                <li>
                    Na troca para um plano mais caro, você paga a diferença pelos dias que faltam. Do mensal para o
                    anual, paga o ano com desconto do que sobra do mês. As outras trocas valem no fim do período pago.
                </li>
                <li>
                    Se a fatura atrasar mais de 5 dias, a criação de orçamentos é bloqueada até o pagamento ou a mudança
                    para o plano grátis. O que você já fez continua disponível para consulta.
                </li>
                <li>
                    Se o preço do seu plano mudar, avisamos antes da cobrança com o valor novo, e você pode cancelar.
                </li>
            </ul>

            <h2>5. Cancelamento e devolução</h2>
            <ul>
                <li>
                    Você cancela a assinatura quando quiser, na plataforma, sem multa. O plano vale até o fim do período
                    pago e depois vira o plano grátis.
                </li>
                <li>
                    Quando a lei garante o direito de arrependimento, você pode desistir em até 7 dias da contratação e
                    receber de volta o que pagou. Escreva para {RESPONSAVEL.email_privacidade}.
                </li>
                <li>Fora desses casos e dos outros previstos em lei, o período já pago não é devolvido.</li>
            </ul>

            <h2>6. Pagamento pelo link do orçamento</h2>
            <p>Este item vale se o seu plano incluir o pagamento pelo link e você ativar o recebimento.</p>
            <ul>
                <li>
                    Com a sua autorização, abrimos uma conta no Asaas em nome do titular que você informar. O Asaas
                    analisa os dados, pode pedir documentos ou recusar, e a conta segue também as regras dele.
                </li>
                <li>
                    O dinheiro do seu cliente cai nessa conta, sem passar pela conta do FechaDin. Você vê o saldo e
                    transfere por Pix pela plataforma.
                </li>
                <li>
                    O Asaas cobra uma taxa por pagamento. Em cada orçamento, você escolhe se ela sai do que você recebe
                    ou se é somada ao que o cliente paga.
                </li>
                <li>
                    Hoje o FechaDin não cobra comissão sobre esses pagamentos. Se isso mudar, avisamos antes, e a
                    comissão não vale para etapas que já foram liberadas para pagamento.
                </li>
                <li>
                    Devolução, contestação de compra no cartão e disputa com o seu cliente são responsabilidade sua,
                    inclusive o valor que o Asaas descontar por causa delas.
                </li>
                <li>
                    Antes de excluir a conta do FechaDin, transfira o saldo e espere cair o que foi pago no cartão. As
                    cobranças em aberto são canceladas na exclusão. A conta no Asaas não é encerrada por nós: para isso,
                    fale com o Asaas.
                </li>
            </ul>

            <h2>7. O que é responsabilidade sua</h2>
            <ul>
                <li>
                    Conferir o orçamento antes de enviar. A inteligência artificial pode errar item, quantidade, preço
                    ou texto, inclusive ao ler a sua tabela de preços ou buscar um preço no catálogo. O que vai para o
                    seu cliente é decisão sua.
                </li>
                <li>
                    O trabalho orçado, o preço, o prazo, a entrega, a nota fiscal e o pagamento são entre você e o seu
                    cliente. O FechaDin não participa desse negócio, mesmo quando o pagamento é feito pelo link.
                </li>
                <li>
                    Ter o direito de usar os dados do seu cliente, as fotos e os documentos que mandar. Veja o{" "}
                    <Link href="/dpa/">acordo de tratamento de dados</Link>.
                </li>
            </ul>

            <h2>8. O que não pode</h2>
            <ul>
                <li>Usar o FechaDin para atividade ilegal, golpe ou para se passar por outra pessoa ou empresa.</li>
                <li>Enviar spam, conteúdo ofensivo ou material que viole direitos de terceiros.</li>
                <li>Mandar dados sensíveis, como informações de saúde, religião, biometria ou dados de crianças.</li>
                <li>Tentar invadir, sobrecarregar ou copiar o sistema.</li>
            </ul>
            <p>Se isso acontecer, podemos suspender ou encerrar a conta.</p>

            <h2>9. O que é seu e o que é nosso</h2>
            <p>
                Os seus orçamentos, o seu catálogo, a sua marca, as suas fotos e os dados dos seus clientes continuam
                sendo seus. Você nos autoriza a usar esse conteúdo só para fazer o serviço funcionar. A marca, o site e
                o sistema FechaDin são nossos.
            </p>
            <p>A aprovação pelo link registra nome, data, hora, IP, navegador e a versão aprovada.</p>
            <p>Esse registro ajuda a comprovar o aceite, mas não é uma assinatura eletrônica certificada.</p>

            <h2>10. Encerramento</h2>
            <ul>
                <li>Você pode excluir a conta quando quiser, nos ajustes da plataforma.</li>
                <li>
                    Conta sem plano pago e sem uso por 90 dias é excluída. Avisamos por e-mail e WhatsApp pelo menos 7
                    dias antes. Quem ativou o recebimento pelo link não entra nessa regra.
                </li>
                <li>Se o serviço for encerrado, avisamos antes para você baixar os seus dados.</li>
            </ul>

            <h2>11. Limites da nossa responsabilidade</h2>
            <p>
                Trabalhamos para o serviço ficar no ar, mas pode haver falhas, manutenção e interrupções. Guarde uma
                cópia do que for importante para você. Na medida permitida pela lei, não respondemos por negócio não
                fechado, lucro que deixou de entrar ou erro em orçamento enviado sem conferência. Nada aqui retira
                direitos que a lei garante a você.
            </p>

            <h2>12. Mudanças e foro</h2>
            <p>
                Quando estes termos mudarem, a plataforma pede o seu aceite de novo. Vale a lei brasileira, e o foro é o
                do seu domicílio.
            </p>
        </DocumentoLegal>
    );
}
