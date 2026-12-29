import { asc, eq, getTableColumns } from "drizzle-orm";

import { db } from "../../db/conexao";
import {
    assinaturas,
    atendimentoAnexos,
    atendimentoMensagens,
    atendimentos,
    catalogoApelidos,
    catalogoItens,
    clientes,
    cobrancas,
    consentimentos,
    contasPagamento,
    conversas,
    cupomUsos,
    cupons,
    empresaAtribuicoes,
    empresaConfiguracoes,
    empresas,
    faturas,
    mensagens,
    midias,
    orcamentoEventos,
    orcamentos,
    orcamentoVersoes,
    planos,
    planoVersoes,
    templates,
    transferencias,
    usuarios,
} from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import type { ArquivoZip } from "../../utils/zip";
import * as EmpresaFuncionalidadeUtil from "../planos/empresa-funcionalidade.util";

const NOME_DADOS = "dados.json";

const omitirColuna = <Colunas extends object, Nome extends keyof Colunas & string>(colunas: Colunas, nome: Nome) => {
    return Object.fromEntries(Object.entries(colunas).filter(([chave]) => chave !== nome)) as Omit<Colunas, Nome>;
};

/** Devolve a função que lista os registros de uma chave, sem o campo usado para agrupar. */
const agrupar = <Registro, Chave extends keyof Registro>(registros: Registro[], campo: Chave) => {
    const grupos = new Map<Registro[Chave], Omit<Registro, Chave>[]>();

    for (const { [campo]: chave, ...registro } of registros) {
        const grupo = grupos.get(chave);

        if (grupo) {
            grupo.push(registro);
        } else {
            grupos.set(chave, [registro]);
        }
    }

    return (chave: Registro[Chave]) => grupos.get(chave) ?? [];
};

const buscarCadastro = async (empresaId: string) => {
    const [empresa] = await db.select().from(empresas).where(eq(empresas.id, empresaId));
    const [configuracoes] = await db
        .select(omitirColuna(getTableColumns(empresaConfiguracoes), "empresa_id"))
        .from(empresaConfiguracoes)
        .where(eq(empresaConfiguracoes.empresa_id, empresaId));
    const [modelo] = await db
        .select(omitirColuna(getTableColumns(templates), "empresa_id"))
        .from(templates)
        .where(eq(templates.empresa_id, empresaId));
    const [assinatura] = await db
        .select({
            plano: planos.nome,
            status: assinaturas.status,
            ciclo: assinaturas.ciclo,
            endereco_cobranca: assinaturas.endereco_cobranca,
            teste_termina_em: assinaturas.teste_termina_em,
            periodo_termina_em: assinaturas.periodo_termina_em,
            cancelada_em: assinaturas.cancelada_em,
            cota_extra: assinaturas.cota_extra,
            preco_personalizado_centavos: assinaturas.preco_personalizado_centavos,
            cortesia: assinaturas.cortesia,
            cortesia_termina_em: assinaturas.cortesia_termina_em,
            bloqueio_manual_em: assinaturas.bloqueio_manual_em,
            criado_em: assinaturas.criado_em,
        })
        .from(assinaturas)
        .innerJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id))
        .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
        .where(eq(assinaturas.empresa_id, empresaId));

    const funcionalidades = await EmpresaFuncionalidadeUtil.buscar(db, empresaId);

    const [atribuicao] = await db
        .select(omitirColuna(getTableColumns(empresaAtribuicoes), "empresa_id"))
        .from(empresaAtribuicoes)
        .where(eq(empresaAtribuicoes.empresa_id, empresaId));

    return {
        empresa,
        configuracoes,
        modelo,
        assinatura,
        funcionalidades_proprias: funcionalidades,
        atribuicao_anuncio: atribuicao ?? null,
    };
};

const buscarUsuarios = async (empresaId: string) => {
    const registros = await db
        .select({
            id: usuarios.id,
            nome: usuarios.nome,
            email: usuarios.email,
            papel: usuarios.papel,
            email_verificado_em: usuarios.email_verificado_em,
            criado_em: usuarios.criado_em,
        })
        .from(usuarios)
        .where(eq(usuarios.empresa_id, empresaId));
    const aceites = await db
        .select({
            usuario_id: consentimentos.usuario_id,
            tipo: consentimentos.tipo,
            versao_documento: consentimentos.versao_documento,
            ip: consentimentos.ip,
            message_id: consentimentos.message_id,
            criado_em: consentimentos.criado_em,
        })
        .from(consentimentos)
        .innerJoin(usuarios, eq(usuarios.id, consentimentos.usuario_id))
        .where(eq(usuarios.empresa_id, empresaId));
    const listarAceites = agrupar(aceites, "usuario_id");

    return registros.map((usuario) => ({ ...usuario, consentimentos: listarAceites(usuario.id) }));
};

const buscarFaturas = (empresaId: string) => {
    return db
        .select({
            tipo: faturas.tipo,
            status: faturas.status,
            descricao: faturas.descricao,
            valor_centavos: faturas.valor_centavos,
            desconto_centavos: faturas.desconto_centavos,
            vencimento: faturas.vencimento,
            pago_em: faturas.pago_em,
        })
        .from(faturas)
        .where(eq(faturas.empresa_id, empresaId))
        .orderBy(asc(faturas.vencimento));
};

const buscarCuponsUsados = (empresaId: string) => {
    return db
        .select({ codigo: cupons.codigo, usado_em: cupomUsos.criado_em })
        .from(cupomUsos)
        .innerJoin(cupons, eq(cupons.id, cupomUsos.cupom_id))
        .where(eq(cupomUsos.empresa_id, empresaId))
        .orderBy(asc(cupomUsos.criado_em));
};

const buscarClientes = (empresaId: string) => {
    return db
        .select(omitirColuna(getTableColumns(clientes), "empresa_id"))
        .from(clientes)
        .where(eq(clientes.empresa_id, empresaId))
        .orderBy(asc(clientes.nome));
};

/** O índice dos orçamentos fica de fora: é cópia do que já sai neles. */
const buscarCatalogo = async (empresaId: string) => {
    const itens = await db
        .select({
            id: catalogoItens.id,
            nome: catalogoItens.nome,
            descricao: catalogoItens.descricao,
            unidade: catalogoItens.unidade,
            preco_centavos: catalogoItens.preco_centavos,
            origem: catalogoItens.origem,
            criado_em: catalogoItens.criado_em,
        })
        .from(catalogoItens)
        .where(eq(catalogoItens.empresa_id, empresaId))
        .orderBy(asc(catalogoItens.nome));
    const apelidos = await db
        .select({ catalogo_item_id: catalogoApelidos.catalogo_item_id, termo: catalogoApelidos.termo })
        .from(catalogoApelidos)
        .where(eq(catalogoApelidos.empresa_id, empresaId));
    const listarApelidos = agrupar(apelidos, "catalogo_item_id");

    return itens.map((item) => ({ ...item, apelidos: listarApelidos(item.id).map(({ termo }) => termo) }));
};

const buscarOrcamentos = async (empresaId: string) => {
    const registros = await db
        .select(omitirColuna(getTableColumns(orcamentos), "empresa_id"))
        .from(orcamentos)
        .where(eq(orcamentos.empresa_id, empresaId))
        .orderBy(asc(orcamentos.numero));
    // O token é a senha do link público: não sai do sistema num arquivo.
    const versoes = await db
        .select(omitirColuna(getTableColumns(orcamentoVersoes), "token"))
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(eq(orcamentos.empresa_id, empresaId))
        .orderBy(asc(orcamentoVersoes.numero));
    const eventos = await db
        .select(getTableColumns(orcamentoEventos))
        .from(orcamentoEventos)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoEventos.orcamento_id))
        .where(eq(orcamentos.empresa_id, empresaId))
        .orderBy(asc(orcamentoEventos.criado_em));
    const listarVersoes = agrupar(versoes, "orcamento_id");
    const listarEventos = agrupar(eventos, "orcamento_id");

    return registros.map((orcamento) => ({
        ...orcamento,
        versoes: listarVersoes(orcamento.id),
        eventos: listarEventos(orcamento.id),
    }));
};

const buscarMensagens = async (empresaId: string) => {
    const registros = await db
        .select({
            id: mensagens.id,
            direcao: mensagens.direcao,
            tipo: mensagens.tipo,
            texto: mensagens.texto,
            criado_em: mensagens.criado_em,
        })
        .from(mensagens)
        .innerJoin(conversas, eq(conversas.id, mensagens.conversa_id))
        .where(eq(conversas.empresa_id, empresaId))
        .orderBy(asc(mensagens.criado_em));
    const arquivos = await db
        .select({
            mensagem_id: midias.mensagem_id,
            tipo: midias.tipo,
            nome_arquivo: midias.nome_arquivo,
            url: midias.url,
            texto: midias.texto,
            chave: midias.chave,
        })
        .from(midias)
        .where(eq(midias.empresa_id, empresaId));
    const listarMidias = agrupar(arquivos, "mensagem_id");

    return registros.map((mensagem) => ({ ...mensagem, midias: listarMidias(mensagem.id) }));
};

/** A credencial da conta fica de fora: é uma senha. */
const buscarRecebimentos = async (empresaId: string) => {
    const [conta] = await db
        .select({
            provedor: contasPagamento.provedor,
            provedor_conta_id: contasPagamento.provedor_conta_id,
            status: contasPagamento.status,
            criado_em: contasPagamento.criado_em,
        })
        .from(contasPagamento)
        .where(eq(contasPagamento.empresa_id, empresaId));
    const pagamentos = await db
        .select(omitirColuna(getTableColumns(cobrancas), "empresa_id"))
        .from(cobrancas)
        .where(eq(cobrancas.empresa_id, empresaId))
        .orderBy(asc(cobrancas.criado_em));
    const saidas = await db
        .select(omitirColuna(getTableColumns(transferencias), "empresa_id"))
        .from(transferencias)
        .where(eq(transferencias.empresa_id, empresaId))
        .orderBy(asc(transferencias.criado_em));

    return { conta: conta ?? null, cobrancas: pagamentos, transferencias: saidas };
};

const buscarAtendimentos = async (empresaId: string) => {
    const registros = await db
        .select({
            id: atendimentos.id,
            tipo: atendimentos.tipo,
            status: atendimentos.status,
            assunto: atendimentos.assunto,
            criado_em: atendimentos.criado_em,
        })
        .from(atendimentos)
        .where(eq(atendimentos.empresa_id, empresaId))
        .orderBy(asc(atendimentos.criado_em));
    const conversa = await db
        .select({
            id: atendimentoMensagens.id,
            atendimento_id: atendimentoMensagens.atendimento_id,
            autor: atendimentoMensagens.autor,
            texto: atendimentoMensagens.texto,
            criado_em: atendimentoMensagens.criado_em,
        })
        .from(atendimentoMensagens)
        .innerJoin(atendimentos, eq(atendimentos.id, atendimentoMensagens.atendimento_id))
        .where(eq(atendimentos.empresa_id, empresaId))
        .orderBy(asc(atendimentoMensagens.criado_em));
    const anexos = await db
        .select({ mensagem_id: atendimentoAnexos.mensagem_id, chave: atendimentoAnexos.chave })
        .from(atendimentoAnexos)
        .innerJoin(atendimentoMensagens, eq(atendimentoMensagens.id, atendimentoAnexos.mensagem_id))
        .innerJoin(atendimentos, eq(atendimentos.id, atendimentoMensagens.atendimento_id))
        .where(eq(atendimentos.empresa_id, empresaId));
    const listarAnexos = agrupar(anexos, "mensagem_id");
    const listarConversa = agrupar(
        conversa.map((mensagem) => ({ ...mensagem, anexos: listarAnexos(mensagem.id) })),
        "atendimento_id",
    );

    return registros.map((atendimento) => ({ ...atendimento, mensagens: listarConversa(atendimento.id) }));
};

const montarNomePdf = (numero: number, versao: number, sufixo = ""): string => {
    return `orcamentos/orcamento-${String(numero).padStart(4, "0")}-v${versao}${sufixo}.pdf`;
};

/**
 * `dados.json` e os arquivos da empresa, lidos um por vez conforme são pedidos. No JSON, cada chave do
 * armazenamento vira o caminho do arquivo dentro do ZIP.
 */
export const montarArquivos = async (empresaId: string): Promise<AsyncIterable<ArquivoZip>> => {
    const dados = {
        exportado_em: new Date(),
        ...(await buscarCadastro(empresaId)),
        usuarios: await buscarUsuarios(empresaId),
        faturas: await buscarFaturas(empresaId),
        cupons_usados: await buscarCuponsUsados(empresaId),
        clientes: await buscarClientes(empresaId),
        catalogo: await buscarCatalogo(empresaId),
        orcamentos: await buscarOrcamentos(empresaId),
        recebimentos: await buscarRecebimentos(empresaId),
        mensagens: await buscarMensagens(empresaId),
        atendimentos: await buscarAtendimentos(empresaId),
    };

    const nomesPdf = new Map(
        dados.orcamentos.flatMap((orcamento) =>
            orcamento.versoes.flatMap(({ pdf_chave, pdf_celular_chave, numero }) => [
                [pdf_chave, montarNomePdf(orcamento.numero, numero)] as const,
                [pdf_celular_chave, montarNomePdf(orcamento.numero, numero, "-celular")] as const,
            ]),
        ),
    );
    const prefixo = ArmazenamentoUtil.montarPrefixo(empresaId);
    const chaves = await ArmazenamentoUtil.listarEmpresa(empresaId);

    const montarNome = (chave: string): string => nomesPdf.get(chave) ?? chave.replace(prefixo, "arquivos/");
    const trocarChave = (_campo: string, valor: unknown) => {
        return typeof valor === "string" && valor.startsWith(prefixo) ? montarNome(valor) : valor;
    };

    const conteudoJson = Buffer.from(JSON.stringify(dados, trocarChave, 2));

    return (async function* () {
        yield { nome: NOME_DADOS, conteudo: conteudoJson };

        for (const chave of chaves) {
            yield { nome: montarNome(chave), conteudo: await ArmazenamentoUtil.ler(chave) };
        }
    })();
};
