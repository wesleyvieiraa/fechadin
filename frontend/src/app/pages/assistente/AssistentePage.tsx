import type { UsuarioLogado } from "@fechadin/shared";
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router";

import Carregando from "../../components/Carregando";
import ErroCarregamento from "../../components/ErroCarregamento";
import { useEmpresa, useEncerrarAssistente } from "../../queries/empresa.queries";
import { extrairMensagemErro } from "../../utils/alerts";
import * as RascunhoUtil from "../../utils/rascunho";
import PassoCondicoes from "./PassoCondicoes";
import PassoContato from "./PassoContato";
import PassoMarca from "./PassoMarca";

const PASSOS = ["marca", "contato", "condicoes"];
const RASCUNHO_PASSO = "passo";

/**
 * Assistente inicial: cada passo tem a sua URL e salva sozinho. Enquanto ele está pendente, a entrada
 * sem passo na URL volta ao último passo aberto neste navegador.
 */
export default function AssistentePage({ usuario }: { usuario: UsuarioLogado }) {
    const navegar = useNavigate();
    const { pathname } = useLocation();
    const { data: empresa, isError, refetch } = useEmpresa();
    const encerrarAssistente = useEncerrarAssistente();

    const passoAtual = PASSOS.find((passo) => pathname === `/assistente/${passo}`);

    useEffect(() => {
        if (passoAtual) {
            RascunhoUtil.salvar(usuario.id, RASCUNHO_PASSO, passoAtual);
        }
    }, [passoAtual, usuario.id]);

    if (isError && !empresa) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    if (!empresa) {
        return <Carregando />;
    }

    const encerrar = () => {
        encerrarAssistente.mutate(undefined, {
            onSuccess: () => {
                RascunhoUtil.limpar(usuario.id, RASCUNHO_PASSO);
                void navegar("/");
            },
        });
    };

    const passoInicial =
        (usuario.assistente_pendente && RascunhoUtil.ler<string>(usuario.id, RASCUNHO_PASSO)) || PASSOS[0];

    return (
        <Routes>
            <Route
                path="marca"
                element={
                    <PassoMarca
                        usuarioId={usuario.id}
                        empresa={empresa}
                        aoAvancar={() => void navegar("/assistente/contato")}
                    />
                }
            />
            <Route
                path="contato"
                element={
                    <PassoContato
                        usuarioId={usuario.id}
                        empresa={empresa}
                        emailConta={usuario.email}
                        aoAvancar={() => void navegar("/assistente/condicoes")}
                    />
                }
            />
            <Route
                path="condicoes"
                element={
                    <PassoCondicoes
                        usuarioId={usuario.id}
                        empresa={empresa}
                        aoAvancar={encerrar}
                        encerrando={encerrarAssistente.isPending}
                        erroEncerrar={
                            encerrarAssistente.isError ? extrairMensagemErro(encerrarAssistente.error) : undefined
                        }
                    />
                }
            />
            <Route path="*" element={<Navigate to={`/assistente/${passoInicial}`} replace />} />
        </Routes>
    );
}
