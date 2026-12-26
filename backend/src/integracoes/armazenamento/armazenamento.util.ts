import { FormatoPdf } from "@fechadin/shared";
import { v7 as uuidv7 } from "uuid";

import { ETIQUETAS_MIDIA_BRUTA, type EtiquetasArquivo } from "./armazenamento";
import { provedorArmazenamento } from "./armazenamento.fabrica";

type Arquivo = { conteudo: Buffer; tipo: string; etiquetas?: EtiquetasArquivo };

/** Pasta com todos os arquivos da empresa. */
export const montarPrefixo = (empresaId: string): string => `tenants/${empresaId}/`;

const enviar = async (chave: string, { conteudo, tipo, etiquetas }: Arquivo): Promise<string> => {
    await provedorArmazenamento.enviar(chave, conteudo, tipo, etiquetas);

    return chave;
};

/** Grava com um nome novo a cada envio e devolve a chave. */
export const enviarLogo = (empresaId: string, conteudo: Buffer) => {
    return enviar(`${montarPrefixo(empresaId)}logo/${uuidv7()}.png`, { conteudo, tipo: "image/png" });
};

/** Grava sempre no mesmo lugar para a mesma versão e o mesmo formato, e devolve a chave. */
export const enviarPdfOrcamento = (
    empresaId: string,
    orcamentoId: string,
    versao: number,
    formato: FormatoPdf,
    conteudo: Buffer,
) => {
    const nome = formato === FormatoPdf.CELULAR ? `v${versao}-celular.pdf` : `v${versao}.pdf`;

    return enviar(`${montarPrefixo(empresaId)}orcamentos/${orcamentoId}/${nome}`, {
        conteudo,
        tipo: "application/pdf",
    });
};

/** Arquivo recebido na conversa, com a tag de mídia bruta; devolve a chave. */
export const enviarMidia = (empresaId: string, midiaId: string, { conteudo, tipo }: Arquivo) => {
    return enviar(`${montarPrefixo(empresaId)}midias/${midiaId}`, { conteudo, tipo, etiquetas: ETIQUETAS_MIDIA_BRUTA });
};

/** Foto de item, em JPEG, que dura enquanto o orçamento existir; devolve a chave. */
export const enviarImagemOrcamento = (empresaId: string, conteudo: Buffer) => {
    return enviar(`${montarPrefixo(empresaId)}orcamentos/imagens/${uuidv7()}.jpg`, { conteudo, tipo: "image/jpeg" });
};

/** Imagem de um atendimento, em JPEG; devolve a chave. */
export const enviarAnexoAtendimento = (empresaId: string, conteudo: Buffer) => {
    return enviar(`${montarPrefixo(empresaId)}atendimentos/${uuidv7()}.jpg`, { conteudo, tipo: "image/jpeg" });
};

/** Pasta dos backups do banco; a regra de lifecycle do bucket apaga o que está nela depois de 14 dias. */
export const PREFIXO_BACKUPS = "backups/";

/** Backup do banco (`pg_dump` em formato custom), fora da pasta das empresas; devolve a chave. */
export const enviarBackup = async (nome: string, caminho: string) => {
    const chave = `${PREFIXO_BACKUPS}${nome}`;

    await provedorArmazenamento.enviarArquivo(chave, caminho, "application/octet-stream");

    return chave;
};

/** Chaves de todos os backups do banco ainda guardados. */
export const listarBackups = () => provedorArmazenamento.listar(PREFIXO_BACKUPS);

export const ler = (chave: string) => provedorArmazenamento.ler(chave);

export const remover = (chave: string) => provedorArmazenamento.remover(chave);

/** Chaves de todos os arquivos da empresa. */
export const listarEmpresa = (empresaId: string) => provedorArmazenamento.listar(montarPrefixo(empresaId));

/** Apaga todos os arquivos da empresa; repetir não lança erro. */
export const removerEmpresa = async (empresaId: string) => {
    for (const chave of await listarEmpresa(empresaId)) {
        await remover(chave);
    }
};

export const assinarUrl = (chave: string) => provedorArmazenamento.assinarUrl(chave);
