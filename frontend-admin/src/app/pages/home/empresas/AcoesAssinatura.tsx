import { type EmpresaDetalhada, PermissaoAdmin } from "@fechadin/shared";
import { useState } from "react";

import Botao from "../../../components/Botao";
import { usePode } from "../../../queries/autenticacao.queries";
import { useDefinirBloqueio, useEncerrarCortesia, usePlanosEmpresa } from "../../../queries/empresa.queries";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import { alertaErroApi, confirmar } from "../../../utils/alerts";
import ModalCortesia from "./ModalCortesia";
import ModalCota from "./ModalCota";
import ModalPrazoTeste from "./ModalPrazoTeste";
import ModalPreco from "./ModalPreco";
import ModalTrocarPlano from "./ModalTrocarPlano";

type ModalAberto = "teste" | "cota" | "plano" | "preco" | "cortesia";

/** Botões do que o administrador pode fazer e a situação do cliente permite; sem nenhum, nada aparece. */
export default function AcoesAssinatura({ empresa }: { empresa: EmpresaDetalhada }) {
    const pode = usePode();
    const [modal, setModal] = useState<ModalAberto | null>(null);
    const podeCortesia = pode(PermissaoAdmin.ASSINATURA_CORTESIA);
    const podeTrocar = pode(PermissaoAdmin.ASSINATURA_TROCAR_PLANO) && empresa.pode_trocar_plano;
    const { data: planos, refetch: buscarPlanos } = usePlanosEmpresa(podeCortesia || podeTrocar);
    const encerrarCortesia = useEncerrarCortesia(empresa.id);
    const definirBloqueio = useDefinirBloqueio(empresa.id);

    const { cortesia } = empresa.assinatura;
    const bloqueada = empresa.bloqueio_manual;
    const planosPagos = planos?.filter(({ preco_centavos }) => preco_centavos > 0);
    const fechar = () => setModal(null);

    const abrirComPlanos = async (aberto: ModalAberto) => {
        const resultado = planos ? null : await buscarPlanos();

        if (resultado?.isError) {
            alertaErroApi(resultado.error);

            return;
        }

        setModal(aberto);
    };

    const tirarCortesia = async () => {
        const confirmado = await confirmar({
            titulo: "Encerrar a cortesia?",
            mensagem: `${empresa.nome} passa agora para o plano Grátis.`,
            textoConfirmar: "Encerrar",
            destrutiva: true,
        });

        if (confirmado) {
            encerrarCortesia.mutate(undefined, { onError: alertaErroApi });
        }
    };

    const alternarBloqueio = async () => {
        const confirmado = await confirmar({
            titulo: `${bloqueada ? "Desbloquear" : "Bloquear"} ${empresa.nome}?`,
            mensagem: bloqueada
                ? "O cliente volta a criar orçamentos, dentro do plano dele."
                : "O cliente entra e vê tudo, mas não cria nem edita orçamentos. A cobrança continua, e pagar não desbloqueia.",
            textoConfirmar: bloqueada ? "Desbloquear" : "Bloquear",
            destrutiva: !bloqueada,
        });

        if (confirmado) {
            definirBloqueio.mutate(!bloqueada, { onError: alertaErroApi });
        }
    };

    const botoes = [
        podeTrocar ? (
            <Botao key="plano" variante="secundario" onClick={() => void abrirComPlanos("plano")}>
                Trocar plano
            </Botao>
        ) : null,
        pode(PermissaoAdmin.ASSINATURA_PRECO) && empresa.pode_definir_preco && empresa.valores ? (
            <Botao key="preco" variante="secundario" onClick={() => setModal("preco")}>
                Definir preço
            </Botao>
        ) : null,
        pode(PermissaoAdmin.ASSINATURA_TESTE) && empresa.pode_alterar_teste ? (
            <Botao key="teste" variante="secundario" onClick={() => setModal("teste")}>
                Alterar teste
            </Botao>
        ) : null,
        pode(PermissaoAdmin.ASSINATURA_COTA) ? (
            <Botao key="cota" variante="secundario" onClick={() => setModal("cota")}>
                Dar orçamentos
            </Botao>
        ) : null,
        podeCortesia ? (
            <Botao key="cortesia" variante="secundario" onClick={() => void abrirComPlanos("cortesia")}>
                {cortesia ? "Alterar cortesia" : "Dar cortesia"}
            </Botao>
        ) : null,
        podeCortesia && cortesia ? (
            <Botao
                key="encerrar"
                variante="texto"
                carregando={encerrarCortesia.isPending}
                onClick={() => void tirarCortesia()}
            >
                Encerrar cortesia
            </Botao>
        ) : null,
        pode(PermissaoAdmin.CLIENTES_BLOQUEAR) ? (
            <Botao
                key="bloqueio"
                variante={bloqueada ? "secundario" : "perigo"}
                carregando={definirBloqueio.isPending}
                onClick={() => void alternarBloqueio()}
            >
                {bloqueada ? "Desbloquear" : "Bloquear"}
            </Botao>
        ) : null,
    ].filter(Boolean);

    if (botoes.length === 0) {
        return null;
    }

    return (
        <>
            <div className={styles.acoes}>{botoes}</div>

            {modal === "teste" ? <ModalPrazoTeste empresa={empresa} aoFechar={fechar} /> : null}
            {modal === "cota" ? <ModalCota empresa={empresa} aoFechar={fechar} /> : null}
            {modal === "preco" && empresa.valores ? (
                <ModalPreco empresa={empresa} valores={empresa.valores} aoFechar={fechar} />
            ) : null}
            {modal === "plano" && planosPagos ? (
                <ModalTrocarPlano empresa={empresa} planos={planosPagos} aoFechar={fechar} />
            ) : null}
            {modal === "cortesia" && planosPagos ? (
                <ModalCortesia empresa={empresa} planos={planosPagos} aoFechar={fechar} />
            ) : null}
        </>
    );
}
