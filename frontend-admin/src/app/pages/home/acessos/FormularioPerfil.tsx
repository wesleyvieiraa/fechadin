import { type DadosPerfilAcesso, esquemaPerfilAcesso, type PerfilAcesso, PermissaoAdmin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useController, useForm } from "react-hook-form";
import { useNavigate } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTexto from "../../../components/CampoTexto";
import Cartao from "../../../components/Cartao";
import { useSalvarPerfil } from "../../../queries/acesso.queries";
import { usePode, useUsuarioLogado } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/FormularioPlano.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import * as AcessosUtils from "./AcessosUtils";
import GradePermissoes from "./GradePermissoes";

/** Cria um perfil ou, com `perfil`, edita; quem não pode alterar vê tudo travado. */
export default function FormularioPerfil({ perfil }: { perfil?: PerfilAcesso }) {
    const navegar = useNavigate();
    const pode = usePode();
    const { data: usuario } = useUsuarioLogado();
    const salvarPerfil = useSalvarPerfil(perfil?.id);

    const formulario = useForm<DadosPerfilAcesso>({
        resolver: zodResolver(esquemaPerfilAcesso),
        defaultValues: AcessosUtils.valoresPerfil(perfil),
    });
    const { field: campoPermissoes, fieldState } = useController({ control: formulario.control, name: "permissoes" });

    const disponiveis = usuario?.permissoes ?? [];
    const proprio = perfil !== undefined && perfil.id === usuario?.perfil.id;
    const somenteLeitura =
        perfil !== undefined &&
        (perfil.acesso_total ||
            proprio ||
            !pode(PermissaoAdmin.PERFIS_EDITAR) ||
            perfil.permissoes.some((permissao) => !disponiveis.includes(permissao)));

    const obterMotivo = () => {
        if (perfil?.acesso_total) {
            return "Este perfil tem acesso total, inclusive ao que for criado depois. Ele não pode ser alterado.";
        }

        return proprio
            ? "Este é o seu perfil. Peça a outra pessoa para alterar."
            : "Você pode consultar este perfil, mas não alterar.";
    };

    const enviar = formulario.handleSubmit((dados) => {
        salvarPerfil.mutate(dados, {
            onSuccess: () => {
                navegar("/perfis-acesso");
                alertaSucesso("Perfil salvo.");
            },
        });
    });

    return (
        <Cartao titulo={perfil ? perfil.nome : "Novo perfil de acesso"}>
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                {somenteLeitura ? <Aviso>{obterMotivo()}</Aviso> : null}

                {somenteLeitura ? null : (
                    <div className={styles.campos}>
                        <CampoTexto controle={formulario.control} nome="nome" rotulo="Nome" maxLength={60} />
                        <CampoTexto
                            controle={formulario.control}
                            nome="descricao"
                            rotulo="Descrição"
                            maxLength={200}
                            textoApoio="Opcional. Para que serve o perfil."
                        />
                    </div>
                )}

                {fieldState.error ? <Aviso variante="erro">{fieldState.error.message}</Aviso> : null}

                <GradePermissoes
                    marcadas={campoPermissoes.value}
                    disponiveis={disponiveis}
                    somenteLeitura={somenteLeitura}
                    aoMudar={campoPermissoes.onChange}
                />

                <div className={styles.acoes}>
                    <Botao variante="secundario" onClick={() => navegar("/perfis-acesso")}>
                        {somenteLeitura ? "Voltar" : "Cancelar"}
                    </Botao>
                    {somenteLeitura ? null : (
                        <Botao type="submit" carregando={salvarPerfil.isPending}>
                            Salvar perfil
                        </Botao>
                    )}
                </div>
            </form>
        </Cartao>
    );
}
