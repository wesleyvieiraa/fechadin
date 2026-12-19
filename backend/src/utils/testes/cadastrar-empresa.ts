import type { DadosCadastro } from "@fechadin/shared";

import { db } from "../../db/conexao";
import * as EmpresaUtil from "../../modulos/empresas/empresa.util";

/** Dados válidos de cadastro; informe o plano e o que o teste precisar mudar. */
export const montarCadastro = (dados: Partial<DadosCadastro> & { plano_id: string }): DadosCadastro => ({
    nome: "João Silva",
    email: "joao@empresa.test",
    whatsapp: "42999991234",
    ramo: "reformas",
    senha: "senha-de-teste",
    aceite_termos: true,
    codigo: "000000",
    origem: {},
    atribuicao: { consentimento_anuncios: false, evento_id: "0193f0c2-6f0a-7000-8000-000000000001" },
    ...dados,
});

/** Cria a empresa direto no banco, sem passar pelo código do WhatsApp; devolve o id do usuário dono. */
export const cadastrarEmpresa = async (dados: Partial<DadosCadastro> & { plano_id: string }) => {
    const { usuario_id } = await db.transaction((transacao) =>
        EmpresaUtil.cadastrar(transacao, montarCadastro(dados), { ip: "127.0.0.1", user_agent: null }),
    );

    return usuario_id;
};
