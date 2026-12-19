import {
    desmarcarPermissao,
    marcarPermissao,
    MODULOS_PERMISSAO,
    NOMES_TIPO_PERMISSAO,
    type PermissaoAdmin,
    PERMISSOES_ADMIN,
} from "@fechadin/shared";

import styles from "../../../styles/GradePermissoes.module.css";

type PropsGradePermissoes = {
    marcadas: PermissaoAdmin[];
    /** As que quem edita tem; as outras ficam travadas. */
    disponiveis: PermissaoAdmin[];
    somenteLeitura?: boolean;
    aoMudar: (marcadas: PermissaoAdmin[]) => void;
};

/** Permissões em blocos por módulo. Marcar uma leva junto as que ela requer; desmarcar tira as que dependem dela. */
export default function GradePermissoes({
    marcadas,
    disponiveis,
    somenteLeitura = false,
    aoMudar,
}: PropsGradePermissoes) {
    const mudar = (permissoes: PermissaoAdmin[], marcar: boolean) => {
        aoMudar(permissoes.reduce(marcar ? marcarPermissao : desmarcarPermissao, marcadas));
    };

    return (
        <div className={styles.grade}>
            {MODULOS_PERMISSAO.map(({ modulo, nome, permissoes }) => {
                const liberadas = permissoes.filter((permissao) => disponiveis.includes(permissao));
                const quantidade = permissoes.filter((permissao) => marcadas.includes(permissao)).length;
                const todas = quantidade === permissoes.length;

                return (
                    <fieldset key={modulo} className={styles.modulo} disabled={somenteLeitura}>
                        <legend className={styles.oculto}>{nome}</legend>

                        <label className={styles.topo}>
                            <input
                                type="checkbox"
                                aria-label={`Marcar tudo em ${nome}`}
                                checked={todas}
                                disabled={liberadas.length === 0}
                                ref={(caixa) => {
                                    if (caixa) {
                                        caixa.indeterminate = quantidade > 0 && !todas;
                                    }
                                }}
                                onChange={() => mudar(liberadas, !liberadas.every((chave) => marcadas.includes(chave)))}
                            />
                            <span className={styles.nome}>{nome}</span>
                            <span className={styles.contagem}>
                                {quantidade} de {permissoes.length}
                            </span>
                        </label>

                        {permissoes.map((permissao) => {
                            const { rotulo, tipo } = PERMISSOES_ADMIN[permissao];

                            return (
                                <label key={permissao} className={styles.permissao}>
                                    <input
                                        type="checkbox"
                                        checked={marcadas.includes(permissao)}
                                        disabled={!disponiveis.includes(permissao)}
                                        onChange={(evento) => mudar([permissao], evento.target.checked)}
                                    />
                                    <span>{rotulo}</span>
                                    <small>{NOMES_TIPO_PERMISSAO[tipo]}</small>
                                </label>
                            );
                        })}
                    </fieldset>
                );
            })}
        </div>
    );
}
