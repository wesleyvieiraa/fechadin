import { type AdministradorLogado, PermissaoAdmin } from "@fechadin/shared";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";

import Carregando from "../../components/Carregando";
import Layout from "../../layout/Layout";
import { filtrarMenu } from "../../layout/MenuConfig";
import ModuloPendente from "./ModuloPendente";

const AtendimentosPage = lazy(() => import("./atendimentos/AtendimentosPage"));
const AuditoriaPage = lazy(() => import("./auditoria/AuditoriaPage"));
const AssinaturasPage = lazy(() => import("./cobranca/AssinaturasPage"));
const AdministradoresPage = lazy(() => import("./acessos/AdministradoresPage"));
const BlogPage = lazy(() => import("./blog/BlogPage"));
const ConfiguracoesPage = lazy(() => import("./configuracoes/ConfiguracoesPage"));
const CuponsPage = lazy(() => import("./cupons/CuponsPage"));
const FaturasPage = lazy(() => import("./cobranca/FaturasPage"));
const EmpresasPage = lazy(() => import("./empresas/EmpresasPage"));
const IaPage = lazy(() => import("./ia/IaPage"));
const PainelPage = lazy(() => import("./painel/PainelPage"));
const PerfisAcessoPage = lazy(() => import("./acessos/PerfisAcessoPage"));
const PlanosPage = lazy(() => import("./planos/PlanosPage"));
const SistemaPage = lazy(() => import("./sistema/SistemaPage"));
const TitularesPage = lazy(() => import("./titulares/TitularesPage"));
const ComponentesPage = import.meta.env.DEV ? lazy(() => import("./componentes/ComponentesPage")) : null;

const ROTAS_PRONTAS = [
    "/painel",
    "/empresas",
    "/atendimentos",
    "/configuracoes",
    "/planos",
    "/cupons",
    "/blog/posts",
    "/blog/temas",
    "/blog/sugestoes",
    "/blog/buscas",
    "/assinaturas",
    "/faturas",
    "/administradores",
    "/perfis-acesso",
    "/ia/modelos",
    "/ia/tarefas",
    "/ia/prompts",
    "/ia/cambio",
    "/ia/custos",
    "/sistema/filas",
    "/sistema/webhooks",
    "/sistema/gateway",
    "/sistema/falhas",
    "/auditoria",
    "/titulares",
    "/componentes",
];

/** Área logada. As rotas declaradas aqui vencem a rota genérica de módulo pendente do menu. */
export default function HomePage({ usuario }: { usuario: AdministradorLogado }) {
    const rotasPendentes = filtrarMenu(usuario.permissoes)
        .flatMap((item) => (item.submenu ? item.submenu.map(({ rota }) => rota) : [item.rota]))
        .filter((rota) => !ROTAS_PRONTAS.includes(rota));

    const pode = (permissao: PermissaoAdmin) => usuario.permissoes.includes(permissao);

    return (
        <Layout usuario={usuario}>
            <Suspense fallback={<Carregando />}>
                <Routes>
                    <Route path="/painel" element={<PainelPage />} />
                    {pode(PermissaoAdmin.CLIENTES_VISUALIZAR) ? (
                        <Route path="/empresas/*" element={<EmpresasPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.ATENDIMENTOS_VISUALIZAR) ? (
                        <Route path="/atendimentos/*" element={<AtendimentosPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.PLANOS_VISUALIZAR) ? (
                        <Route path="/planos/*" element={<PlanosPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.CUPONS_VISUALIZAR) ? (
                        <Route path="/cupons/*" element={<CuponsPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.BLOG_VISUALIZAR) ? <Route path="/blog/*" element={<BlogPage />} /> : null}
                    {pode(PermissaoAdmin.ASSINATURA_VALORES) ? (
                        <Route path="/assinaturas" element={<AssinaturasPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.ASSINATURA_FATURAS) ? (
                        <Route path="/faturas" element={<FaturasPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.IA_VISUALIZAR) || pode(PermissaoAdmin.IA_CUSTOS) ? (
                        <Route path="/ia/*" element={<IaPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.AUDITORIA_VISUALIZAR) ? (
                        <Route path="/auditoria" element={<AuditoriaPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.TITULARES_ATENDER) ? (
                        <Route path="/titulares" element={<TitularesPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.SISTEMA_VISUALIZAR) ? (
                        <Route path="/sistema/*" element={<SistemaPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.CONFIGURACOES_VISUALIZAR) ? (
                        <Route path="/configuracoes" element={<ConfiguracoesPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.ADMINISTRADORES_VISUALIZAR) ? (
                        <Route path="/administradores/*" element={<AdministradoresPage />} />
                    ) : null}
                    {pode(PermissaoAdmin.PERFIS_VISUALIZAR) ? (
                        <Route path="/perfis-acesso/*" element={<PerfisAcessoPage />} />
                    ) : null}
                    {ComponentesPage ? <Route path="/componentes" element={<ComponentesPage />} /> : null}

                    {rotasPendentes.map((rota) => (
                        <Route key={rota} path={rota} element={<ModuloPendente />} />
                    ))}

                    <Route path="*" element={<Navigate to="/painel" replace />} />
                </Routes>
            </Suspense>
        </Layout>
    );
}
