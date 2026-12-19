import { descreverCupom, formatarDia, PermissaoAdmin } from "@fechadin/shared";
import { Power, PowerOff, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router";

import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import LinkVoltar from "../../../components/LinkVoltar";
import ListaDados from "../../../components/ListaDados";
import { usePode } from "../../../queries/autenticacao.queries";
import { useCupom } from "../../../queries/cupom.queries";
import { useListaPlanos } from "../../../queries/plano.queries";
import styles from "../../../styles/Cupons.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import * as CuponsUtils from "./CuponsUtils";
import FormularioCupom from "./FormularioCupom";
import UsosCupom from "./UsosCupom";
import { useAcoesCupom } from "./useAcoesCupom";

const FILTROS_PLANOS = {
    busca: "",
    page: 1,
    rows: 100,
    ordenar_por: "nome",
    direcao: "asc",
    arquivados: false,
} as const;

export default function DetalheCupom() {
    const { cupomId = "" } = useParams();
    const navegar = useNavigate();
    const pode = usePode();
    const { data: cupom, isPending, isError, error, refetch } = useCupom(cupomId);
    const { data: planos } = useListaPlanos(FILTROS_PLANOS);
    const { alternarAtivo, excluir, ocupado } = useAcoesCupom();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    const nomesPlanos = new Map((planos?.data ?? []).map(({ id, nome }) => [id, nome]));
    const podeEditar = pode(PermissaoAdmin.CUPONS_EDITAR);

    return (
        <div className={styles.pagina}>
            <header className={styles.topo}>
                <LinkVoltar para="/cupons" rotulo="Voltar para os cupons" />
                <h2 className={styles.titulo}>{cupom.codigo}</h2>
                <Carimbo {...CuponsUtils.CARIMBOS_SITUACAO[cupom.situacao]} />
                <span className={styles.acoesTopo}>
                    {podeEditar ? (
                        <Botao variante="secundario" disabled={ocupado} onClick={() => void alternarAtivo(cupom)}>
                            {cupom.ativo ? (
                                <PowerOff size={18} aria-hidden="true" />
                            ) : (
                                <Power size={18} aria-hidden="true" />
                            )}
                            {cupom.ativo ? "Desativar" : "Ativar"}
                        </Botao>
                    ) : null}
                    {pode(PermissaoAdmin.CUPONS_EXCLUIR) && cupom.usos === 0 ? (
                        <Botao
                            variante="perigo"
                            disabled={ocupado}
                            onClick={() => void excluir(cupom, () => navegar("/cupons"))}
                        >
                            <Trash2 size={18} aria-hidden="true" />
                            Excluir
                        </Botao>
                    ) : null}
                </span>
            </header>

            <Cartao titulo="Resumo" subtitulo={cupom.descricao || undefined}>
                <ListaDados
                    dados={[
                        { rotulo: "Desconto", valor: descreverCupom(cupom) },
                        { rotulo: "Usos", valor: CuponsUtils.descreverUsos(cupom) },
                        { rotulo: "Validade", valor: CuponsUtils.descreverValidade(cupom) },
                        { rotulo: "Vale para", valor: CuponsUtils.descreverRestricoes(cupom, nomesPlanos) },
                        { rotulo: "Criado em", valor: formatarDia(cupom.criado_em) },
                    ]}
                />
            </Cartao>

            {podeEditar ? <FormularioCupom key={cupom.id} cupom={cupom} /> : null}

            <UsosCupom cupomId={cupom.id} />
        </div>
    );
}
