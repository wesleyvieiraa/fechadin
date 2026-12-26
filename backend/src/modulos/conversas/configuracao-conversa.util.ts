import {
    type ConfiguracaoConversa,
    esquemaCondicoesEmpresa,
    EtapaConfiguracao,
    PapelUsuario,
    StatusMidia,
    TipoMidia,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { conversas, empresas, mensagens, usuarios } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { ErroApi } from "../../utils/erros";
import * as DadosEmpresaUtil from "../empresas/dados-empresa.util";
import * as EnderecoUtil from "../enderecos/endereco.util";
import { interpretar, type MidiaResposta, type Resposta } from "./configuracao-resposta.util";
import * as ConfiguracaoTextoUtil from "./configuracao-texto.util";
import type { EmpresaConfiguracao } from "./configuracao-texto.util";
import type { MensagemPendente } from "./conversa.util";
import * as MensagemUtil from "./mensagem.util";

type Conversa = typeof conversas.$inferSelect;

/** O que foi feito com a resposta; `aviso` abre a próxima pergunta. */
type Resultado = { aviso: string; repetir?: boolean; mudancas?: Partial<ConfiguracaoConversa> };

const ETAPAS = Object.values(EtapaConfiguracao);

export const INICIAL: ConfiguracaoConversa = { etapa: EtapaConfiguracao.LOGO, cor_sugerida: null, pagamento: null };

export const PERGUNTA_INICIAL = ConfiguracaoTextoUtil.PERGUNTA_LOGO;

/** Dados da empresa enquanto a configuração inicial está aberta; `null` depois de encerrada, aqui ou na plataforma. */
const carregarPendente = async (empresaId: string): Promise<EmpresaConfiguracao | null> => {
    const [registro] = await db
        .select({ email_conta: usuarios.email, encerrado_em: empresas.assistente_encerrado_em })
        .from(empresas)
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .where(eq(empresas.id, empresaId));

    return !registro || registro.encerrado_em
        ? null
        : { ...(await DadosEmpresaUtil.buscar(empresaId)), email_conta: registro.email_conta };
};

const precisaPerguntar = (etapa: EtapaConfiguracao, empresa: EmpresaConfiguracao, pagamento: string | null) => {
    const condicoes: Record<EtapaConfiguracao, boolean> = {
        logo: !empresa.logo_url,
        cor: !empresa.cor_principal,
        documento: !empresa.documento,
        telefone: !empresa.telefone,
        email: !empresa.email,
        endereco: !empresa.cidade,
        pagamento: !empresa.pagamento_padrao,
        validade: pagamento !== null,
        observacoes: Boolean(empresa.pagamento_padrao) && !empresa.observacoes_padrao,
    };

    return condicoes[etapa];
};

/** Primeira etapa sem resposta a partir da posição; `null` quando não falta nenhuma. */
const buscarEtapa = (inicio: number, empresa: EmpresaConfiguracao, configuracao: ConfiguracaoConversa) => {
    const etapa = ETAPAS.slice(inicio).find((opcao) => precisaPerguntar(opcao, empresa, configuracao.pagamento));

    return etapa ? { ...configuracao, etapa } : null;
};

const receberLogo = async (empresaId: string, mensagem: MensagemPendente): Promise<Resultado> => {
    const imagem = mensagem.midias.find(({ status, chave }) => status === StatusMidia.PRONTA && chave);

    if (!imagem) {
        return { aviso: ConfiguracaoTextoUtil.LOGO_ILEGIVEL, repetir: true };
    }

    const conteudo = await ArmazenamentoUtil.ler(imagem.chave_transparente ?? imagem.chave!);
    const { cor_sugerida } = await DadosEmpresaUtil.trocarLogo(empresaId, conteudo);

    return { aviso: "Logo guardado.", mudancas: { cor_sugerida } };
};

const receberCep = async (empresaId: string, cep: string, numero: string): Promise<Resultado> => {
    const endereco = await EnderecoUtil.buscarPorCep(cep);
    const { logradouro, bairro, cidade, uf } = endereco;

    await DadosEmpresaUtil.salvarCampos(empresaId, {
        cep,
        logradouro: logradouro || null,
        bairro: bairro || null,
        numero: numero || null,
        cidade,
        uf,
    });

    const partes = [logradouro, numero, bairro, `${cidade} - ${uf}`].filter(Boolean);

    return { aviso: `Endereço: ${partes.join(", ")}.` };
};

const receberValidade = async (empresaId: string, pagamento: string, dias: number): Promise<Resultado> => {
    const condicoes = esquemaCondicoesEmpresa.parse({
        pagamento_padrao: pagamento,
        parcelas_padrao: null,
        acrescimo_padrao_percentual: null,
        validade_padrao_dias: dias,
        observacoes_padrao: "",
    });

    await DadosEmpresaUtil.salvarCondicoes(empresaId, condicoes);

    return {
        aviso: `Pagamento: ${pagamento}. Validade: ${dias} ${dias === 1 ? "dia" : "dias"}.`,
        mudancas: { pagamento: null },
    };
};

/** Grava o valor da etapa, já validado. */
const receberValor = async (
    empresaId: string,
    { etapa, pagamento }: ConfiguracaoConversa,
    valor: string,
): Promise<Resultado> => {
    switch (etapa) {
        case EtapaConfiguracao.COR:
            await DadosEmpresaUtil.salvarCor(empresaId, valor);

            return { aviso: "Cor guardada." };
        case EtapaConfiguracao.DOCUMENTO:
        case EtapaConfiguracao.TELEFONE:
        case EtapaConfiguracao.EMAIL:
            await DadosEmpresaUtil.salvarCampos(empresaId, { [etapa]: valor });

            return { aviso: "Guardado." };
        case EtapaConfiguracao.PAGAMENTO:
            return { aviso: `Pagamento: ${valor}.`, mudancas: { pagamento: valor } };
        case EtapaConfiguracao.VALIDADE:
            return receberValidade(empresaId, pagamento!, Number(valor));
        case EtapaConfiguracao.OBSERVACOES:
            await DadosEmpresaUtil.salvarObservacoes(empresaId, valor);

            return { aviso: "Observação guardada." };
        default:
            throw new Error(`Etapa sem valor em texto: ${etapa}`);
    }
};

const obterSugestao = ({ etapa, cor_sugerida }: ConfiguracaoConversa, empresa: EmpresaConfiguracao): string => {
    const { wa_id, email_conta } = empresa;

    if (etapa === EtapaConfiguracao.COR) {
        return cor_sugerida!;
    }

    return etapa === EtapaConfiguracao.TELEFONE ? wa_id.slice(2) : email_conta;
};

const aplicar = async (
    empresaId: string,
    empresa: EmpresaConfiguracao,
    configuracao: ConfiguracaoConversa,
    resposta: Exclude<Resposta, { tipo: "parar" }>,
    mensagem: MensagemPendente,
): Promise<Resultado> => {
    switch (resposta.tipo) {
        case "invalida":
            return { aviso: resposta.motivo, repetir: true };
        case "pular":
            return configuracao.etapa === EtapaConfiguracao.VALIDADE
                ? { aviso: ConfiguracaoTextoUtil.SEM_VALIDADE, mudancas: { pagamento: null } }
                : { aviso: "" };
        case "logo":
            return receberLogo(empresaId, mensagem);
        case "cep":
            return receberCep(empresaId, resposta.cep, resposta.numero);
        case "cidade":
            await DadosEmpresaUtil.salvarCampos(empresaId, { cidade: resposta.cidade, uf: resposta.uf });

            return { aviso: `Cidade: ${resposta.cidade} - ${resposta.uf}.` };
        case "sugestao":
            return receberValor(empresaId, configuracao, obterSugestao(configuracao, empresa));
        case "valor":
            return receberValor(empresaId, configuracao, resposta.valor);
    }
};

/** Transforma em aviso o erro que a pessoa resolve mandando de novo. */
const avisarErro = (erro: unknown, { etapa }: ConfiguracaoConversa): Resultado => {
    if (!(erro instanceof ErroApi)) {
        throw erro;
    }

    const aviso =
        etapa === EtapaConfiguracao.ENDERECO ? ConfiguracaoTextoUtil.CEP_NAO_ENCONTRADO : erro.mensagens.join(" ");

    return { aviso, repetir: true };
};

const identificarMidia = ({ midias }: MensagemPendente): MidiaResposta => {
    if (midias.length === 0) {
        return null;
    }

    return midias.every(({ tipo, mime }) => tipo === TipoMidia.IMAGEM || mime.startsWith("image/"))
        ? "imagem"
        : "outra";
};

/** Grava a resposta e como a configuração ficou, numa transação só. */
const concluir = async (
    { id }: Conversa,
    mensagemId: string,
    texto: string,
    configuracao: ConfiguracaoConversa | null,
) => {
    await db.transaction(async (transacao) => {
        await transacao.update(conversas).set({ configuracao }).where(eq(conversas.id, id));
        await MensagemUtil.gravarSaida(transacao, {
            conversa_id: id,
            chave_envio: `${mensagemId}-configuracao`,
            texto,
        });
        await transacao.update(mensagens).set({ processada_em: new Date() }).where(eq(mensagens.id, mensagemId));
    });
};

/**
 * Responde à mensagem mais antiga quando ela responde à configuração inicial. Devolve `false`, sem mudar nada além
 * de encerrar a configuração terminada na plataforma, quando a mensagem é outro assunto; as seguintes têm o seu job.
 */
export const responder = async (conversa: Conversa, pendentes: MensagemPendente[]): Promise<boolean> => {
    const [mensagem] = pendentes;
    const { configuracao, empresa_id } = conversa;
    const resposta = mensagem && interpretar(conversa, mensagem.texto, identificarMidia(mensagem));

    if (!resposta || !configuracao) {
        return false;
    }

    const empresa = await carregarPendente(empresa_id);

    if (!empresa) {
        await db.update(conversas).set({ configuracao: null }).where(eq(conversas.id, conversa.id));

        return false;
    }

    if (resposta.tipo === "parar") {
        await DadosEmpresaUtil.encerrarAssistente(empresa_id);
        await concluir(conversa, mensagem.id, ConfiguracaoTextoUtil.PARADA, null);

        return true;
    }

    const { aviso, repetir, mudancas } = await aplicar(empresa_id, empresa, configuracao, resposta, mensagem).catch(
        (erro: unknown) => avisarErro(erro, configuracao),
    );
    const atual = { ...configuracao, ...mudancas };
    const atualizada = { ...(await DadosEmpresaUtil.buscar(empresa_id)), email_conta: empresa.email_conta };
    const proxima = repetir ? atual : buscarEtapa(ETAPAS.indexOf(atual.etapa) + 1, atualizada, atual);

    if (!proxima) {
        await DadosEmpresaUtil.encerrarAssistente(empresa_id);
    }

    const continuacao = proxima
        ? ConfiguracaoTextoUtil.montarPergunta(proxima, atualizada)
        : ConfiguracaoTextoUtil.CONCLUIDA;

    await concluir(conversa, mensagem.id, [aviso, continuacao].filter(Boolean).join("\n\n"), proxima);

    return true;
};

type Lembrete = { texto: string; configuracao: ConfiguracaoConversa };

/** Pergunta em aberto, ou a primeira de quem ainda não começou; `null` quando a configuração já terminou. */
export const montarLembrete = async ({ empresa_id, configuracao }: Conversa): Promise<Lembrete | null> => {
    const empresa = await carregarPendente(empresa_id);
    const atual = empresa && (configuracao ?? buscarEtapa(0, empresa, INICIAL));

    return atual ? { texto: ConfiguracaoTextoUtil.montarPergunta(atual, empresa), configuracao: atual } : null;
};
