import { type ConteudoPublico, formatarDia, formatarNumeroOrcamento } from "@fechadin/shared";

import styles from "../../styles/CabecalhoEmpresa.module.css";
import { extrairIniciais } from "../../utils/Utils";

type PropsCabecalhoEmpresa = { conteudo: ConteudoPublico; logoUrl: string | null };

/** Faixa na cor da empresa, com a marca dela, o cliente e as datas. */
export default function CabecalhoEmpresa({ conteudo, logoUrl }: PropsCabecalhoEmpresa) {
    const { empresa, cliente, numero, emitido_em, valido_ate } = conteudo;

    return (
        <header className={styles.faixa}>
            <div className={`${styles.centro} ds-entrada`}>
                <div className={styles.marca}>
                    <span className={styles.logo}>
                        {logoUrl ? <img src={logoUrl} alt="" /> : extrairIniciais(empresa.nome)}
                    </span>
                    <strong>{empresa.nome}</strong>
                </div>
                <div className={styles.identificacao}>
                    <p>Orçamento {formatarNumeroOrcamento(numero)} para</p>
                    <h1>{cliente.nome}</h1>
                    <p>
                        Emitido em {formatarDia(emitido_em)} · válido até {formatarDia(valido_ate)}
                    </p>
                </div>
            </div>
        </header>
    );
}
