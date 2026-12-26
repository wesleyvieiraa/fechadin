import { NOMES_TIPO_PEDIDO_TITULAR, type TipoPedidoTitular } from "@fechadin/shared";

import { env } from "../../config/env";
import type { MensagemEmail } from "./email";
import { type ConteudoEmail, montarCorpo } from "./email.layout";

type EmailPronto = Omit<MensagemEmail, "para">;

const montarEmail = (assunto: string, conteudo: ConteudoEmail): EmailPronto => ({
    assunto,
    ...montarCorpo(conteudo),
});

const montarUrl = (caminho: string) => new URL(caminho, env.APP_URL).href;

export const montarCodigoSenha = ({ codigo, validadeMinutos }: { codigo: string; validadeMinutos: number }) =>
    montarEmail("Seu código para criar uma senha nova", {
        previa: `O código vale por ${validadeMinutos} minutos.`,
        titulo: "Crie sua senha nova",
        paragrafos: [`Digite este código no FechaDin. Ele vale por ${validadeMinutos} minutos.`],
        codigo,
        observacao:
            "Não pediu? Ignore este e-mail. Sua senha continua a mesma. Não passe o código para ninguém: a equipe do FechaDin nunca pede.",
    });

export const montarRespostaAtendimento = (atendimento: { id: string; assunto: string }) =>
    montarEmail("O suporte do FechaDin respondeu você", {
        previa: `Atendimento: ${atendimento.assunto}`,
        titulo: "Tem resposta para você",
        paragrafos: ["O suporte respondeu o seu atendimento. Veja a resposta e continue a conversa na plataforma."],
        detalhes: [{ rotulo: "Atendimento", valor: atendimento.assunto }],
        botao: { texto: "Ver resposta", url: montarUrl(`/ajuda/${atendimento.id}`) },
    });

export const montarContaInativa = ({ dia }: { dia: string }) =>
    montarEmail(`Sua conta no FechaDin será excluída em ${dia}`, {
        previa: `Entre até lá para manter seus orçamentos e clientes.`,
        titulo: "Sua conta está sem uso",
        paragrafos: [
            "Faz tempo que ninguém usa a sua conta no FechaDin. Se continuar assim, ela será excluída, com os orçamentos, os clientes e os dados da empresa.",
            "Para manter a conta, entre na plataforma ou mande uma mensagem para o número do FechaDin no WhatsApp.",
        ],
        detalhes: [{ rotulo: "Data da exclusão", valor: dia }],
        botao: { texto: "Entrar na conta", url: montarUrl("/") },
        observacao: "Se não quiser mais usar, não precisa fazer nada.",
    });

type PedidoEncaminhado = { tipo: TipoPedidoTitular; contato: string; observacao: string | null; empresa_nome: string };

export const montarPedidoTitular = ({ tipo, contato, observacao, empresa_nome }: PedidoEncaminhado) =>
    montarEmail("Pedido de um cliente sobre os dados pessoais dele", {
        previa: `Pedido: ${NOMES_TIPO_PEDIDO_TITULAR[tipo]}. Quem responde é a sua empresa.`,
        titulo: "Um cliente seu pediu algo sobre os dados dele",
        paragrafos: [
            `Uma pessoa entrou em contato com o FechaDin sobre os dados pessoais que a ${empresa_nome} guarda dela. Quem decide e responde é a sua empresa, então estamos encaminhando o pedido para você.`,
            "Responda direto para a pessoa, pelo contato abaixo. Para corrigir ou excluir o cadastro dela, use a tela Clientes da plataforma.",
        ],
        detalhes: [
            { rotulo: "Pedido", valor: NOMES_TIPO_PEDIDO_TITULAR[tipo] },
            { rotulo: "Contato da pessoa", valor: contato },
            ...(observacao ? [{ rotulo: "Detalhes do pedido", valor: observacao }] : []),
        ],
        botao: { texto: "Abrir clientes", url: montarUrl("/clientes") },
    });
