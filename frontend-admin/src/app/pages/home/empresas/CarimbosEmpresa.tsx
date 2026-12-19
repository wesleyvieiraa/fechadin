import { type Empresa, NOMES_STATUS_ASSINATURA } from "@fechadin/shared";

import Carimbo from "../../../components/Carimbo";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import * as EmpresasUtils from "./EmpresasUtils";

type PropsCarimbosEmpresa = {
    empresa: Pick<Empresa, "assinatura_status" | "cortesia" | "bloqueio_manual">;
};

/** Situação da assinatura e o que o suporte mudou nela. */
export default function CarimbosEmpresa({ empresa }: PropsCarimbosEmpresa) {
    const { assinatura_status, cortesia, bloqueio_manual } = empresa;

    return (
        <span className={styles.carimbos}>
            {cortesia ? (
                <Carimbo rotulo="Cortesia" variante="marca" />
            ) : (
                <Carimbo
                    rotulo={NOMES_STATUS_ASSINATURA[assinatura_status]}
                    variante={EmpresasUtils.VARIANTES_STATUS[assinatura_status]}
                />
            )}
            {bloqueio_manual ? <Carimbo rotulo="Bloqueado pelo suporte" variante="erro" /> : null}
        </span>
    );
}
