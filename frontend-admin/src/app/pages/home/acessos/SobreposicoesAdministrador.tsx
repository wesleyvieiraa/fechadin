import {
    aplicarSobreposicoes,
    descreverDependenciaFaltando,
    MODULOS_PERMISSAO,
    type PerfilAcesso,
    type PermissaoAdmin,
    PERMISSOES_ADMIN,
    type SobreposicoesPermissao,
} from "@fechadin/shared";
import { useState } from "react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import SelecaoSobreposicao from "../../../components/SelecaoSobreposicao";
import styles from "../../../styles/SobreposicoesAdministrador.module.css";

type PropsSobreposicoesAdministrador = {
    perfil: PerfilAcesso;
    sobreposicoes: SobreposicoesPermissao;
    /** As que quem edita tem; as outras ficam travadas. */
    disponiveis: PermissaoAdmin[];
    aoMudar: (sobreposicoes: SobreposicoesPermissao) => void;
};

/** O que a conta tem de diferente do perfil. */
export default function SobreposicoesAdministrador({
    perfil,
    sobreposicoes,
    disponiveis,
    aoMudar,
}: PropsSobreposicoesAdministrador) {
    const [soMudadas, setSoMudadas] = useState(false);

    if (perfil.acesso_total) {
        return <Aviso>{perfil.nome} tem acesso total. Não há o que liberar ou negar só para esta conta.</Aviso>;
    }

    const faltando = descreverDependenciaFaltando(aplicarSobreposicoes(perfil.permissoes, sobreposicoes));
    const quantidade = Object.keys(sobreposicoes).length;
    const filtrando = soMudadas && quantidade > 0;

    const mudar = (permissao: PermissaoAdmin, valor: boolean | undefined) => {
        const proximas = { ...sobreposicoes, [permissao]: valor };

        if (valor === undefined) {
            delete proximas[permissao];
        }

        aoMudar(proximas);
    };

    return (
        <section className={styles.secao}>
            <div className={styles.topo}>
                <div>
                    <h3>Só para esta conta</h3>
                    <p>Libere ou negue o que for diferente do perfil {perfil.nome}.</p>
                </div>

                {quantidade > 0 ? (
                    <div className={styles.acoes}>
                        <Botao variante="texto" onClick={() => setSoMudadas(!soMudadas)}>
                            {filtrando ? "Ver todas" : `Ver só as mudadas (${quantidade})`}
                        </Botao>
                        <Botao variante="texto" onClick={() => aoMudar({})}>
                            Voltar ao perfil
                        </Botao>
                    </div>
                ) : null}
            </div>

            {faltando ? <Aviso variante="alerta">{faltando}</Aviso> : null}

            <div className={styles.modulos}>
                {MODULOS_PERMISSAO.map(({ modulo, nome, permissoes }) => {
                    const visiveis = permissoes.filter(
                        (permissao) => !filtrando || sobreposicoes[permissao] !== undefined,
                    );

                    return visiveis.length > 0 ? (
                        <div key={modulo} className={styles.modulo}>
                            <h4>{nome}</h4>

                            {visiveis.map((permissao) => (
                                <SelecaoSobreposicao
                                    key={permissao}
                                    rotulo={PERMISSOES_ADMIN[permissao].rotulo}
                                    origem="Perfil"
                                    padrao={perfil.permissoes.includes(permissao)}
                                    valor={sobreposicoes[permissao]}
                                    textoNegar="Negar"
                                    disabled={!disponiveis.includes(permissao)}
                                    aoMudar={(valor) => mudar(permissao, valor)}
                                />
                            ))}
                        </div>
                    ) : null;
                })}
            </div>
        </section>
    );
}
