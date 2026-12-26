import { PermissaoAdmin } from "@fechadin/shared";

import { db } from "../conexao";
import { perfisAcesso } from "../schema";

/** Cria os perfis iniciais; não faz nada se já houver algum, para não refazer o que foi excluído. */
export const semearPerfis = async () => {
    const [existente] = await db.select({ id: perfisAcesso.id }).from(perfisAcesso).limit(1);

    if (existente) {
        return;
    }

    await db.insert(perfisAcesso).values([
        { nome: "Administrador", descricao: "Acesso total ao painel.", acesso_total: true },
        {
            nome: "Suporte",
            descricao:
                "Consulta os clientes, os cupons e os modelos e preços da IA, entra como cliente só para ver, estende o teste, dá orçamentos extras, reenvia cobranças e responde os atendimentos.",
            permissoes: [
                PermissaoAdmin.CLIENTES_VISUALIZAR,
                PermissaoAdmin.CLIENTES_ENTRAR,
                PermissaoAdmin.ASSINATURA_VALORES,
                PermissaoAdmin.ASSINATURA_FATURAS,
                PermissaoAdmin.ASSINATURA_TESTE,
                PermissaoAdmin.ASSINATURA_COTA,
                PermissaoAdmin.ASSINATURA_REENVIAR_COBRANCA,
                PermissaoAdmin.ATENDIMENTOS_VISUALIZAR,
                PermissaoAdmin.ATENDIMENTOS_RESPONDER,
                PermissaoAdmin.CUPONS_VISUALIZAR,
                PermissaoAdmin.IA_VISUALIZAR,
            ],
        },
    ]);
};
