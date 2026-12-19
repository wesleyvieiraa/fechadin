import {
    type Administrador,
    type DadosAdministrador,
    esquemaEdicaoAdministrador,
    esquemaNovoAdministrador,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useController, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePerfis } from "../../../queries/acesso.queries";
import { useUsuarioLogado } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/FormularioPlano.module.css";
import * as AcessosUtils from "./AcessosUtils";
import SobreposicoesAdministrador from "./SobreposicoesAdministrador";

type PropsFormularioAdministrador = {
    administrador?: Administrador;
    salvando: boolean;
    aoSalvar: (dados: DadosAdministrador) => void;
};

/** Dados da conta, perfil e o que muda só para ela; ninguém altera o próprio acesso. */
export default function FormularioAdministrador({ administrador, salvando, aoSalvar }: PropsFormularioAdministrador) {
    const navegar = useNavigate();
    const { data: usuario } = useUsuarioLogado();
    const { data: perfis, isPending, isError, refetch } = usePerfis();

    const formulario = useForm<DadosAdministrador>({
        resolver: zodResolver(administrador ? esquemaEdicaoAdministrador : esquemaNovoAdministrador),
        defaultValues: AcessosUtils.valoresAdministrador(administrador),
    });
    const { field: campoSobreposicoes } = useController({ control: formulario.control, name: "sobreposicoes" });
    const perfilId = useWatch({ control: formulario.control, name: "perfil_id" });

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const disponiveis = usuario?.permissoes ?? [];
    const propriaConta = administrador !== undefined && administrador.id === usuario?.id;
    const perfil = perfis.find(({ id }) => id === perfilId);
    const opcoesPerfil = perfis
        .filter(
            ({ id, permissoes }) =>
                id === administrador?.perfil.id || permissoes.every((permissao) => disponiveis.includes(permissao)),
        )
        .map(({ id, nome }) => ({ valor: id, rotulo: nome }));

    const enviar = formulario.handleSubmit((dados) => {
        aoSalvar({ ...dados, sobreposicoes: perfil?.acesso_total ? {} : dados.sobreposicoes });
    });

    return (
        <Cartao titulo={administrador ? `Editar ${administrador.nome}` : "Novo administrador"}>
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                <div className={styles.campos}>
                    <CampoTexto controle={formulario.control} nome="nome" rotulo="Nome" maxLength={120} />
                    <CampoTexto
                        controle={formulario.control}
                        nome="email"
                        rotulo="E-mail"
                        tipo="email"
                        autoComplete="off"
                    />
                    <CampoTexto
                        controle={formulario.control}
                        nome="senha"
                        rotulo={administrador ? "Nova senha" : "Senha"}
                        tipo="password"
                        autoComplete="new-password"
                        textoApoio={
                            administrador
                                ? "Vazio: mantém a atual. Trocar encerra as sessões abertas."
                                : "Use 12 caracteres ou mais."
                        }
                    />
                    {propriaConta ? null : (
                        <CampoSelecao
                            controle={formulario.control}
                            nome="perfil_id"
                            rotulo="Perfil de acesso"
                            opcoes={opcoesPerfil}
                        />
                    )}
                </div>

                {propriaConta ? (
                    <Aviso>Esta é a sua conta. Para mudar o seu acesso, peça a outra pessoa.</Aviso>
                ) : perfil ? (
                    <SobreposicoesAdministrador
                        perfil={perfil}
                        sobreposicoes={campoSobreposicoes.value}
                        disponiveis={disponiveis}
                        aoMudar={campoSobreposicoes.onChange}
                    />
                ) : null}

                <div className={styles.acoes}>
                    <Botao variante="secundario" onClick={() => navegar("/administradores")}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" carregando={salvando}>
                        {administrador ? "Salvar" : "Cadastrar"}
                    </Botao>
                </div>
            </form>
        </Cartao>
    );
}
