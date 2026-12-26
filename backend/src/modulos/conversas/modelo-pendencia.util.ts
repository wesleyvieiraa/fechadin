import { type AlteracaoModelo, extrairDiaBrasilia } from "@fechadin/shared";

import { redis } from "../../config/redis";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { ErroApi } from "../../utils/erros";
import * as DadosEmpresaUtil from "../empresas/dados-empresa.util";
import * as TemplateUtil from "../templates/template.util";
import * as ModeloTextoUtil from "./modelo-texto.util";

const DOIS_DIAS_SEGUNDOS = 2 * 24 * 60 * 60;

/** Conta por dia de Brasília; a chave some sozinha depois que o dia passa. */
const montarChave = (empresaId: string) => `limite:modelo:empresa:${empresaId}:${extrairDiaBrasilia(new Date())}`;

/** Diz se ainda cabe uma alteração hoje, sem contar nenhuma. */
export const podeAlterar = async (empresaId: string): Promise<boolean> => {
    return Number(await redis.get(montarChave(empresaId))) < ModeloTextoUtil.MAXIMO_ALTERACOES_DIA;
};

const trocarLogo = async (empresaId: string, chave: string) => {
    const conteudo = await ArmazenamentoUtil.ler(chave).catch(() => null);

    if (!conteudo) {
        throw new ErroApi(422, ModeloTextoUtil.LOGO_PERDIDO);
    }

    await DadosEmpresaUtil.trocarLogo(empresaId, conteudo);
};

/**
 * Salva a alteração no modelo da empresa e conta uma no limite do dia. Repetir grava o mesmo resultado. Lança 429
 * com o limite atingido e 422 quando a imagem do logo já foi apagada, sem salvar nada.
 */
export const aplicar = async (empresaId: string, { dados, logo_chave }: AlteracaoModelo) => {
    if (!(await podeAlterar(empresaId))) {
        throw new ErroApi(429, ModeloTextoUtil.LIMITE_DIARIO);
    }

    if (logo_chave) {
        await trocarLogo(empresaId, logo_chave);
    } else if (logo_chave === null) {
        await DadosEmpresaUtil.removerLogo(empresaId);
    }

    if (Object.keys(dados).length > 0) {
        await TemplateUtil.salvar(empresaId, dados);
    }

    const chave = montarChave(empresaId);

    await redis.multi().incr(chave).expire(chave, DOIS_DIAS_SEGUNDOS, "NX").exec();
};
