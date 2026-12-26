import {
    CAMINHOS_DOCUMENTO_LEGAL,
    DOCUMENTOS_LEGAIS,
    formatarCentavos,
    listarItensPlano,
    NOMES_DOCUMENTO_LEGAL,
    OPCOES_RAMO_ATIVIDADE,
    type PlanoPublico,
} from "@fechadin/shared";

import { env } from "../../config/env";

const montarEndereco = (caminho: string) => new URL(caminho, env.LANDING_URL).href;

export const PERGUNTA_NOME = "Qual nome vai no topo dos seus orçamentos? Pode ser o da empresa ou o seu.";

export const BOAS_VINDAS = [
    "Oi! Aqui é o FechaDin. Eu transformo suas mensagens em orçamento com a sua marca.",
    "Vamos criar sua conta por aqui mesmo: são 4 perguntas. Já tem conta com outro número? Escreva por ele. Para desistir, mande *cancelar*.",
    PERGUNTA_NOME,
].join("\n\n");

export const DESISTIU = "Certo, apaguei o que você respondeu. Quando quiser criar a conta, é só me chamar.";

export const SO_TEXTO = "Até a conta ficar pronta, eu só leio texto.";

/** Última resposta a quem não acerta as perguntas; depois dela a conversa fica em silêncio até uma resposta válida. */
export const PEDIR_FORMULARIO = `Não estou conseguindo entender. Se preferir, crie a conta em ${montarEndereco("/cadastro/")} e volte aqui para mandar o primeiro orçamento.`;

export const PERGUNTA_EMAIL = "Qual é o seu e-mail? Ele serve para entrar na plataforma.";

export const montarPerguntaRamo = (): string => {
    const opcoes = OPCOES_RAMO_ATIVIDADE.map(({ rotulo }, i) => `*${i + 1}.* ${rotulo}`);

    return `Qual é o seu ramo? Responda com o número ou escreva o seu.\n\n${opcoes.join("\n")}`;
};

export const PERGUNTA_RAMO_OUTRO = "Qual é o seu ramo? Escreva em poucas palavras.";

const descreverPreco = ({ preco_centavos }: PlanoPublico, diasTeste: number): string => {
    return preco_centavos === 0
        ? "sem custo"
        : `${formatarCentavos(preco_centavos)}/mês, com ${diasTeste} ${diasTeste === 1 ? "dia" : "dias"} de teste`;
};

export const montarPerguntaPlano = (planos: PlanoPublico[], diasTeste: number): string => {
    const opcoes = planos.map((plano, i) => {
        return `*${i + 1}. ${plano.nome}*: ${descreverPreco(plano, diasTeste)}\n${listarItensPlano(plano).join(", ")}`;
    });

    return ["Qual plano você quer? Responda com o número.", ...opcoes].join("\n\n");
};

type DadosResumo = { nome: string; ramo: string; email: string; plano: string };

export const montarPerguntaAceite = ({ nome, ramo, email, plano }: DadosResumo): string => {
    const documentos = DOCUMENTOS_LEGAIS.map((documento) => {
        return `- ${NOMES_DOCUMENTO_LEGAL[documento]}: ${montarEndereco(CAMINHOS_DOCUMENTO_LEGAL[documento])}`;
    });

    return [
        "Confira seus dados:",
        `Nome: ${nome}\nRamo: ${ramo}\nE-mail: ${email}\nPlano: ${plano}`,
        `Para criar a conta, você precisa aceitar:\n${documentos.join("\n")}`,
        "Responda *1* para aceitar e criar a conta, ou *2* para corrigir os dados.",
    ].join("\n\n");
};

/** Leva a senha provisória: só pode sair por um job com o texto cifrado, sem ser gravada em `mensagens`. */
export const montarContaCriada = (email: string, senha: string, proximaPergunta: string): string => {
    return [
        "*Conta criada!* Já pode me mandar o primeiro pedido: cliente, itens, medidas e valores, por texto, áudio, foto ou PDF.",
        `Para entrar na plataforma:\n${env.APP_URL}\nE-mail: ${email}\nSenha provisória: ${senha}\n\nNo primeiro acesso você cria a sua senha.`,
        `Se quiser, já deixo seu orçamento com a sua cara. ${proximaPergunta}`,
    ].join("\n\n");
};
