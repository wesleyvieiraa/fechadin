import { PermissaoAdmin } from "@fechadin/shared";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";

import Botao from "../../../components/Botao";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import LinkVoltar from "../../../components/LinkVoltar";
import { usePode } from "../../../queries/autenticacao.queries";
import { useEmpresa } from "../../../queries/empresa.queries";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import CarimbosEmpresa from "./CarimbosEmpresa";
import CartaoAssinatura from "./CartaoAssinatura";
import CartaoCadastro from "./CartaoCadastro";
import CartaoFaturas from "./CartaoFaturas";
import CartaoFuncionalidades from "./CartaoFuncionalidades";
import ModalEntrarComoCliente from "./ModalEntrarComoCliente";

export default function DetalhesEmpresa() {
    const { empresaId = "" } = useParams();
    const pode = usePode();
    const { data: empresa, isPending, isError, error, refetch } = useEmpresa(empresaId);
    const [entrando, setEntrando] = useState(false);

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    return (
        <div className={styles.pagina}>
            <header className={styles.topo}>
                <LinkVoltar para="/empresas" rotulo="Voltar para os clientes" />
                <h2 className={styles.nome}>{empresa.nome}</h2>
                <CarimbosEmpresa empresa={empresa} />
                {pode(PermissaoAdmin.CLIENTES_ENTRAR) ? (
                    <Botao variante="secundario" className={styles.entrar} onClick={() => setEntrando(true)}>
                        <LogIn size={18} aria-hidden="true" />
                        Entrar como cliente
                    </Botao>
                ) : null}
            </header>

            <div className={styles.colunas}>
                <div className={styles.coluna}>
                    <CartaoAssinatura empresa={empresa} />
                    <CartaoCadastro empresa={empresa} />
                </div>

                <CartaoFuncionalidades empresa={empresa} />
            </div>

            {pode(PermissaoAdmin.ASSINATURA_FATURAS) ? <CartaoFaturas empresaId={empresa.id} /> : null}

            {entrando ? <ModalEntrarComoCliente empresa={empresa} aoFechar={() => setEntrando(false)} /> : null}
        </div>
    );
}
