import "@fontsource/bricolage-grotesque/400.css";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/bricolage-grotesque/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/500.css";
import "@fontsource/lora/600.css";
import "@fontsource/lora/700.css";
import { PapelUsuario, type UsuarioLogado } from "@fechadin/shared";
import { Navigate, Route, Routes, useNavigate } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useEmpresa } from "../../../queries/empresa.queries";
import { useTemplate } from "../../../queries/template.queries";
import styles from "../../../styles/AjustesPage.module.css";
import PassoCondicoes from "../../assistente/PassoCondicoes";
import PassoContato from "../../assistente/PassoContato";
import PassoMarca from "../../assistente/PassoMarca";
import * as AjustesUtils from "./AjustesUtils";
import AssinaturaAjustes from "./assinatura/AssinaturaAjustes";
import EditorModelo from "./EditorModelo";
import LinkAjuda from "./LinkAjuda";
import PrivacidadeAjustes from "./PrivacidadeAjustes";
import RecebimentosAjustes from "./recebimentos/RecebimentosAjustes";
import SecaoAjustes from "./SecaoAjustes";

/** Modelo do orçamento e, em telas próprias, os formulários do assistente inicial. */
export default function AjustesPage({ usuario }: { usuario: UsuarioLogado }) {
    const navegar = useNavigate();
    const consultaEmpresa = useEmpresa();
    const consultaTemplate = useTemplate();

    const { data: empresa } = consultaEmpresa;
    const { data: template } = consultaTemplate;

    if (!empresa || !template) {
        const tentarNovamente = () => {
            void consultaEmpresa.refetch();
            void consultaTemplate.refetch();
        };

        return consultaEmpresa.isError || consultaTemplate.isError ? (
            <ErroCarregamento titulo="Não foi possível abrir os ajustes" aoTentarNovamente={tentarNovamente} />
        ) : (
            <Carregando />
        );
    }

    const propsPasso = {
        empresa,
        usuarioId: usuario.id,
        emAjustes: true,
        aoAvancar: () => void navegar("/ajustes"),
    };

    return (
        <Routes>
            <Route
                index
                element={
                    <div className={styles.pagina}>
                        <div className={`${styles.cabecalho} ds-entrada`}>
                            <h1>Ajustes</h1>
                            <LinkAjuda />
                        </div>
                        <EditorModelo empresa={empresa} template={template} />
                        <SecaoAjustes
                            titulo="Dados da empresa"
                            linhas={AjustesUtils.montarLinhasEmpresa(empresa)}
                            ordem={3}
                        />
                        <SecaoAjustes titulo="Conta" linhas={AjustesUtils.montarLinhasConta(usuario)} ordem={4} />
                    </div>
                }
            />
            <Route path="empresa" element={<PassoMarca {...propsPasso} />} />
            <Route path="contato" element={<PassoContato {...propsPasso} emailConta={usuario.email} />} />
            <Route path="condicoes" element={<PassoCondicoes {...propsPasso} />} />
            {usuario.papel === PapelUsuario.DONO ? (
                <>
                    <Route path="assinatura" element={<AssinaturaAjustes />} />
                    <Route path="recebimentos" element={<RecebimentosAjustes usuario={usuario} />} />
                </>
            ) : null}
            <Route path="privacidade" element={<PrivacidadeAjustes usuario={usuario} />} />
            <Route path="*" element={<Navigate to="/ajustes" replace />} />
        </Routes>
    );
}
