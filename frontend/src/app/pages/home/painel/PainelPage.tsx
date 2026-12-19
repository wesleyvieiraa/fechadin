import { formatarDia, StatusAssinatura, type UsuarioLogado } from "@fechadin/shared";
import { ArrowRight, ChevronRight, Palette } from "lucide-react";
import { Link } from "react-router";

import styles from "../../../styles/PainelPage.module.css";
import * as Utils from "../../../utils/Utils";
import MetricasMes from "./MetricasMes";
import UltimosOrcamentos from "./UltimosOrcamentos";

const descreverPlano = ({ plano_nome, assinatura_status, teste_termina_em }: UsuarioLogado): string => {
    if (assinatura_status !== StatusAssinatura.EM_TESTE || !teste_termina_em) {
        return `Plano ${plano_nome}.`;
    }

    const dia = formatarDia(teste_termina_em);

    return new Date(teste_termina_em) < new Date()
        ? `Seu teste do plano ${plano_nome} terminou em ${dia}.`
        : `Você está testando o plano ${plano_nome} até ${dia}.`;
};

/** Primeira tela depois do login. */
export default function PainelPage({ usuario }: { usuario: UsuarioLogado }) {
    const agora = new Date();

    return (
        <div className={styles.pagina}>
            <header className={`${styles.cabecalho} ds-entrada`}>
                <div>
                    <h1>
                        {Utils.montarSaudacao(agora)}, {usuario.nome.split(" ")[0]}
                    </h1>
                    <p>{descreverPlano(usuario)}</p>
                </div>
                <span className={styles.mes}>{Utils.formatarMes(agora)}</span>
            </header>

            <MetricasMes agora={agora} />

            <section className={styles.ultimos}>
                <div className={styles.tituloSecao}>
                    <h2>Últimos orçamentos</h2>
                    <Link to="/orcamentos" className={styles.verTodos}>
                        Ver todos
                        <ChevronRight className={styles.seta} size={18} aria-hidden="true" />
                    </Link>
                </div>
                <UltimosOrcamentos />
            </section>

            <Link to="/ajustes" className={`${styles.atalho} ds-entrada`} style={{ "--ordem": 4 }}>
                <span className={styles.icone}>
                    <Palette size={22} aria-hidden="true" />
                </span>
                <span className={styles.descricao}>
                    <strong>Sua marca no orçamento</strong>
                    <span>Logo, cores e modelo do PDF, e o que já vem preenchido em cada orçamento.</span>
                </span>
                <ArrowRight className={styles.seta} size={20} aria-hidden="true" />
            </Link>
        </div>
    );
}
