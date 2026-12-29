import { Readable } from "node:stream";

import { esquemaAceiteDocumentos, esquemaExcluirConta } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { ErroApi } from "../../utils/erros";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import { gerarZip } from "../../utils/zip";
import { enfileirarEncerramento } from "../assinaturas/assinaturas.jobs";
import * as SessaoUsuarioUtil from "../autenticacao/sessao-usuario.util";
import * as UsuarioUtil from "../autenticacao/usuario.util";
import * as ContaPagamentoUtil from "../recebimentos/conta-pagamento.util";
import * as ConsentimentoUtil from "./consentimento.util";
import * as ContaUtil from "./conta.util";
import * as ExportacaoUtil from "./exportacao.util";
import { enfileirarRemocaoArquivos } from "./privacidade.jobs";

const JANELA_SEGUNDOS = 15 * 60;
const MAXIMO_EXPORTACOES = 5;
const MAXIMO_TENTATIVAS_EXCLUSAO = 5;

/** O ZIP sai enquanto é montado: nenhuma cópia dos dados fica guardada. */
export const exportar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;

    await limitarTentativas(`exportacao:${empresa_id}`, MAXIMO_EXPORTACOES, JANELA_SEGUNDOS);

    const arquivos = await ExportacaoUtil.montarArquivos(empresa_id);

    return reply
        .type("application/zip")
        .header("content-disposition", 'attachment; filename="fechadin-dados.zip"')
        .header("cache-control", "no-store")
        .send(Readable.from(gerarZip(arquivos), { objectMode: false }));
};

export const excluirConta = async (request: FastifyRequest, reply: FastifyReply) => {
    const { senha } = validarRequest(esquemaExcluirConta, request.body);
    const { id, empresa_id } = request.usuario;

    await limitarTentativas(`excluir_conta:${id}`, MAXIMO_TENTATIVAS_EXCLUSAO, JANELA_SEGUNDOS);
    await UsuarioUtil.exigirSenha(id, senha);

    await ContaPagamentoUtil.prepararExclusao(empresa_id);

    const provedorAssinaturaId = await ContaUtil.excluir(empresa_id);

    if (provedorAssinaturaId) {
        await enfileirarEncerramento(provedorAssinaturaId);
    }

    await enfileirarRemocaoArquivos(empresa_id);
    await SessaoUsuarioUtil.fechar(reply);

    return reply.status(204).send();
};

/** Registra o aceite da versão publicada dos documentos pendentes e devolve a sessão atualizada. */
export const aceitarDocumentos = async (request: FastifyRequest, reply: FastifyReply) => {
    validarRequest(esquemaAceiteDocumentos, request.body);
    const { id, suporte } = request.usuario;

    if (suporte) {
        throw new ErroApi(403, "Só o próprio usuário pode aceitar os documentos.");
    }

    await ConsentimentoUtil.aceitarPendentes(id, obterIp(request));

    return reply.send(await UsuarioUtil.buscarLogado(id));
};
