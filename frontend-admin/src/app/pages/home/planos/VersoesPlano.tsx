import { descreverCota, type PlanoVersao } from "@fechadin/shared";

import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import styles from "../../../styles/VersoesPlano.module.css";
import { formatarDataHora } from "../../../utils/Utils";
import * as PlanosUtils from "./PlanosUtils";

export default function VersoesPlano({ versoes }: { versoes: PlanoVersao[] }) {
    return (
        <Cartao titulo="Versões" semEspaco>
            <ol className={styles.lista}>
                {versoes.map((versao, indice) => (
                    <li key={versao.id} className={styles.versao}>
                        <div className={styles.titulo}>
                            <b>Versão {versao.numero}</b>
                            {indice === 0 ? <Carimbo rotulo="Atual" variante="sucesso" /> : null}
                            <span className={styles.data}>{formatarDataHora(versao.criado_em)}</span>
                        </div>
                        <p>
                            {PlanosUtils.descreverPreco(versao)}, {descreverCota(versao)}
                        </p>
                        <p className={styles.modulos}>{PlanosUtils.descreverModulos(versao)}</p>
                    </li>
                ))}
            </ol>
        </Cartao>
    );
}
