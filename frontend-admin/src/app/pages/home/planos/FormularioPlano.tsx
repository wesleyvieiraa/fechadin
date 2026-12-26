import { type DadosPlano, esquemaPlano, type Plano } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoNumero from "../../../components/CampoNumero";
import CampoOpcoes from "../../../components/CampoOpcoes";
import CampoTexto from "../../../components/CampoTexto";
import Cartao from "../../../components/Cartao";
import { useSalvarPlano } from "../../../queries/plano.queries";
import styles from "../../../styles/FormularioPlano.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import * as PlanosUtils from "./PlanosUtils";

/** Cria um plano ou, com `plano`, edita o existente. */
export default function FormularioPlano({ plano }: { plano?: Plano }) {
    const navegar = useNavigate();
    const salvarPlano = useSalvarPlano(plano?.id);

    const formulario = useForm<DadosPlano>({
        resolver: zodResolver(esquemaPlano),
        defaultValues: PlanosUtils.valoresIniciais(plano),
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarPlano.mutate(dados, {
            onSuccess: () => {
                navegar("/planos");
                alertaSucesso("Plano salvo.");
            },
        });
    });

    return (
        <Cartao titulo={plano ? `Editar ${plano.nome}` : "Novo plano"}>
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                {plano ? (
                    <Aviso>
                        Mudar preço, cota ou módulos cria a versão {plano.versao_atual.numero + 1}. Quem já assina
                        continua na versão em que entrou.
                    </Aviso>
                ) : null}

                <div className={styles.campos}>
                    <CampoTexto controle={formulario.control} nome="nome" rotulo="Nome" maxLength={60} />
                    <CampoNumero
                        controle={formulario.control}
                        nome="preco_centavos"
                        rotulo="Preço por mês"
                        formato="moeda"
                        placeholder="R$ 0,00"
                        textoApoio="Use R$ 0,00 para plano gratuito."
                    />
                    <CampoNumero
                        controle={formulario.control}
                        nome="orcamentos_por_dia"
                        rotulo="Orçamentos por dia"
                        textoApoio="Vazio: sem limite por dia."
                    />
                    <CampoNumero
                        controle={formulario.control}
                        nome="orcamentos_por_mes"
                        rotulo="Orçamentos por mês"
                        textoApoio="Vazio: sem limite por mês."
                    />
                </div>

                <CampoOpcoes
                    controle={formulario.control}
                    nome="funcionalidades"
                    rotulo="Módulos liberados"
                    opcoes={PlanosUtils.OPCOES_FUNCIONALIDADE}
                />

                <label className={styles.alternar}>
                    <input type="checkbox" {...formulario.register("mais_vendido")} />
                    <span>
                        <b>Mais vendido</b>
                        <small>
                            Mostra o selo no site, no cadastro e na plataforma. Só um plano por vez: marcar este
                            desmarca o outro.
                        </small>
                    </span>
                </label>

                <div className={styles.acoes}>
                    <Botao variante="secundario" onClick={() => navegar("/planos")}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" carregando={salvarPlano.isPending}>
                        Salvar plano
                    </Botao>
                </div>
            </form>
        </Cartao>
    );
}
