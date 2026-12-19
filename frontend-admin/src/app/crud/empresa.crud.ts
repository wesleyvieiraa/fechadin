import type {
    ConviteSuporte,
    DadosCortesia,
    DadosEntradaSuporte,
    DadosCotaExtra,
    DadosEscolhaPlano,
    DadosFuncionalidadesEmpresa,
    DadosPrazoTeste,
    DadosPrecoPersonalizado,
    Empresa,
    EmpresaDetalhada,
    Fatura,
    FiltrosEmpresas,
    FiltrosFaturas,
    PaginaResultado,
    PlanoPublico,
} from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosEmpresas) => {
    const resposta = await api.post<PaginaResultado<Empresa>>("/empresas/list", filtros);

    return resposta.data;
};

export const get = async (empresaId: string) => {
    const resposta = await api.get<EmpresaDetalhada>(`/empresas/${empresaId}`);

    return resposta.data;
};

export const getPlanos = async () => {
    const resposta = await api.get<PlanoPublico[]>("/empresas/planos");

    return resposta.data;
};

export const getFaturas = async (empresaId: string, filtros: FiltrosFaturas) => {
    const resposta = await api.post<PaginaResultado<Fatura>>(`/empresas/${empresaId}/faturas/list`, filtros);

    return resposta.data;
};

export const reenviarCobranca = async (empresaId: string, faturaId: string) => {
    await api.post(`/empresas/${empresaId}/faturas/${faturaId}/reenviar`);
};

const executar = async (empresaId: string, acao: string, dados?: object) => {
    const resposta = await api.post<EmpresaDetalhada>(`/empresas/${empresaId}/${acao}`, dados);

    return resposta.data;
};

export const alterarPrazoTeste = (empresaId: string, dados: DadosPrazoTeste) => {
    return executar(empresaId, "alterar-prazo-teste", dados);
};

export const trocarPlano = (empresaId: string, dados: DadosEscolhaPlano) => {
    return executar(empresaId, "trocar-plano", dados);
};

export const definirPreco = (empresaId: string, dados: DadosPrecoPersonalizado) => {
    return executar(empresaId, "definir-preco", dados);
};

export const concederCortesia = (empresaId: string, dados: DadosCortesia) => {
    return executar(empresaId, "conceder-cortesia", dados);
};

export const encerrarCortesia = (empresaId: string) => executar(empresaId, "encerrar-cortesia");

export const adicionarCota = (empresaId: string, dados: DadosCotaExtra) => {
    return executar(empresaId, "adicionar-cota", dados);
};

export const bloquear = (empresaId: string) => executar(empresaId, "bloquear");

export const desbloquear = (empresaId: string) => executar(empresaId, "desbloquear");

export const definirFuncionalidades = (empresaId: string, dados: DadosFuncionalidadesEmpresa) => {
    return executar(empresaId, "definir-funcionalidades", dados);
};

export const entrarComoCliente = async (empresaId: string, dados: DadosEntradaSuporte) => {
    const resposta = await api.post<ConviteSuporte>(`/empresas/${empresaId}/entrar-como-cliente`, dados);

    return resposta.data;
};
