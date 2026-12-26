import {
    type ConfiguracaoConversa,
    CORES_MARCA,
    type DadosEmpresa,
    type EtapaConfiguracao,
    formatarWaId,
} from "@fechadin/shared";

import { env } from "../../config/env";
import { OPCOES_PAGAMENTO } from "./configuracao-resposta.util";

export type EmpresaConfiguracao = DadosEmpresa & { email_conta: string };

const PULAR = "Para passar, mande *pular*.";

export const PERGUNTA_LOGO =
    "Me mande a imagem do seu logo. Não tem? Mande *pular*. Para deixar os ajustes para depois, mande *parar*.";

export const CONCLUIDA = `Tudo pronto! Seus próximos orçamentos já saem assim. Para mudar algo, abra ${env.APP_URL}/ajustes. Agora é só me mandar o pedido.`;

export const PARADA = `Certo, paro por aqui. Quando quiser terminar, abra ${env.APP_URL}/ajustes. Agora é só me mandar o pedido.`;

export const LOGO_ILEGIVEL = "Não consegui abrir essa imagem. Mande de novo em PNG ou JPG.";

export const CEP_NAO_ENCONTRADO = "Não achei esse CEP. Confira ou mande só a cidade e o estado.";

export const SEM_VALIDADE = "Sem a validade, não guardei a forma de pagamento. Pergunto as duas em cada orçamento.";

const montarPerguntaCor = (corSugerida: string | null): string => {
    const nomes = CORES_MARCA.map(({ nome }) => nome.toLowerCase()).join(", ");
    const sugestao = corSugerida ? `Achei a cor ${corSugerida} no seu logo: responda *1* para usar. ` : "";

    return `Qual é a cor da sua marca? ${sugestao}Pode ser o nome (${nomes}...) ou o código, como #1f4e8c. ${PULAR}`;
};

export const montarPergunta = (
    { etapa, cor_sugerida }: ConfiguracaoConversa,
    { wa_id, email_conta }: EmpresaConfiguracao,
): string => {
    const perguntas: Record<EtapaConfiguracao, string> = {
        logo: PERGUNTA_LOGO,
        cor: montarPerguntaCor(cor_sugerida),
        documento: `Qual CPF ou CNPJ sai no orçamento? ${PULAR}`,
        telefone: `Qual telefone sai no orçamento? Responda *1* para usar ${formatarWaId(wa_id)} ou mande outro com DDD. ${PULAR}`,
        email: `Qual e-mail de contato sai no orçamento? Responda *1* para usar ${email_conta} ou mande outro. ${PULAR}`,
        endereco: `Qual é o seu endereço? Mande o CEP e o número, como *84010-000, 123*, ou só a cidade e o estado, como *Ponta Grossa - PR*. ${PULAR}`,
        pagamento: [
            "Como você costuma receber? Responda com o número ou escreva do seu jeito.",
            OPCOES_PAGAMENTO.map((opcao, i) => `*${i + 1}.* ${opcao}`).join("\n"),
            PULAR,
        ].join("\n\n"),
        validade: `Por quantos dias seus orçamentos valem? Mande só o número, como *15*. ${PULAR}`,
        observacoes: `Quer uma observação em todos os orçamentos, que o seu cliente vai ler? Escreva *obs:* e o texto, como *obs: material por conta do cliente*. ${PULAR}`,
    };

    return perguntas[etapa];
};

/** Lembrete que vai junto com a geração do PDF, que ainda está a caminho. */
export const montarLembretePdf = (pergunta: string): string => {
    return `Seu PDF já está a caminho. Enquanto isso, vamos deixar os próximos com a sua cara. ${pergunta}`;
};
