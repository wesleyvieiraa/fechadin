import {
    type DadosBuscaTitular,
    type EmpresaTitular,
    esquemaBuscaTitular,
    type FiltrosPedidosTitular,
    NOMES_TIPO_PEDIDO_TITULAR,
    type PedidoTitular,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search, Send } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import CampoTexto from "../../../components/CampoTexto";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useBuscarTitular, useListaPedidosTitular } from "../../../queries/titular.queries";
import styles from "../../../styles/Titulares.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { formatarDataHora } from "../../../utils/Utils";
import ModalEncaminharPedido from "./ModalEncaminharPedido";

const COLUNAS_PEDIDOS: ColunaTabela<PedidoTitular>[] = [
    {
        chave: "criado_em",
        titulo: "Quando",
        ordenavel: true,
        renderizar: (pedido) => <span className={styles.data}>{formatarDataHora(pedido.criado_em)}</span>,
    },
    {
        chave: "tipo",
        titulo: "Pedido",
        renderizar: (pedido) => <Carimbo rotulo={NOMES_TIPO_PEDIDO_TITULAR[pedido.tipo]} />,
    },
    { chave: "contato", titulo: "Contato", renderizar: (pedido) => pedido.contato },
    {
        chave: "empresa",
        titulo: "Encaminhado para",
        renderizar: (pedido) =>
            pedido.empresa_id ? (
                <Link className={styles.link} to={`/empresas/${pedido.empresa_id}`}>
                    {pedido.empresa_nome}
                </Link>
            ) : (
                <span className={styles.apoio}>Conta excluída</span>
            ),
    },
    {
        chave: "administrador",
        titulo: "Por",
        renderizar: (pedido) => pedido.administrador_nome ?? <span className={styles.apoio}>Conta excluída</span>,
    },
];

function ResultadoEmpresa({ empresa, aoEncaminhar }: { empresa: EmpresaTitular; aoEncaminhar: () => void }) {
    return (
        <li className={styles.empresa}>
            <div className={styles.cabecalhoEmpresa}>
                <div>
                    <Link className={styles.link} to={`/empresas/${empresa.empresa_id}`}>
                        {empresa.empresa_nome}
                    </Link>
                    <p className={styles.apoio}>{empresa.dono_email ?? "Sem e-mail do dono"}</p>
                </div>
                <Botao variante="secundario" onClick={aoEncaminhar}>
                    <Send size={16} aria-hidden="true" />
                    Encaminhar pedido
                </Botao>
            </div>

            <div className={styles.dados}>
                <div>
                    <h3 className={styles.tituloDados}>Cadastros de cliente</h3>
                    {empresa.clientes.length > 0 ? (
                        <ul className={styles.lista}>
                            {empresa.clientes.map((cliente) => (
                                <li key={cliente.id}>
                                    <strong>{cliente.nome}</strong>
                                    <span className={styles.apoio}>
                                        {[cliente.telefone, cliente.email].filter(Boolean).join(" · ") || "-"}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className={styles.apoio}>Nenhum cadastro; os dados estão só nos orçamentos.</p>
                    )}
                </div>
                <div>
                    <h3 className={styles.tituloDados}>Orçamentos</h3>
                    {empresa.orcamentos.length > 0 ? (
                        <ul className={styles.lista}>
                            {empresa.orcamentos.map((orcamento) => (
                                <li key={orcamento.id}>
                                    <strong>Nº {orcamento.numero}</strong>
                                    <span className={styles.apoio}>
                                        {orcamento.cliente_nome} · {formatarDataHora(orcamento.criado_em)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className={styles.apoio}>Nenhum orçamento com esse contato.</p>
                    )}
                </div>
            </div>
        </li>
    );
}

export default function TitularesPage() {
    const buscarTitular = useBuscarTitular();
    const [contatoBuscado, setContatoBuscado] = useState("");
    const [encaminhando, setEncaminhando] = useState<EmpresaTitular | null>(null);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [direcao, setDirecao] = useState<FiltrosPedidosTitular["direcao"]>("desc");
    const buscaEstavel = useDebounce(busca.trim());

    const pedidos = useListaPedidosTitular({ ...pagina, direcao, ordenar_por: "criado_em", busca: buscaEstavel });

    const formulario = useForm<DadosBuscaTitular>({
        resolver: zodResolver(esquemaBuscaTitular),
        defaultValues: { contato: "" },
    });

    const enviar = formulario.handleSubmit(({ contato }) => {
        buscarTitular.mutate({ contato }, { onSuccess: () => setContatoBuscado(contato) });
    });

    const encontradas = buscarTitular.data?.empresas;

    return (
        <div className={styles.pagina}>
            <Cartao
                titulo="Localizar dados de um cliente final"
                subtitulo="Busque pelo telefone ou e-mail que a pessoa informou. Cada empresa encontrada é a responsável pelos dados e recebe o pedido."
            >
                <form className={styles.busca} onSubmit={(evento) => void enviar(evento)} noValidate>
                    <CampoTexto
                        controle={formulario.control}
                        nome="contato"
                        rotulo="Telefone ou e-mail"
                        placeholder="(42) 99999-1234 ou nome@email.com"
                        autoComplete="off"
                    />
                    <Botao type="submit" carregando={buscarTitular.isPending}>
                        <Search size={16} aria-hidden="true" />
                        Buscar
                    </Botao>
                </form>

                {buscarTitular.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(buscarTitular.error)}</Aviso>
                ) : null}

                {encontradas && encontradas.length === 0 ? (
                    <Aviso>Nenhuma empresa guarda dados de {contatoBuscado}.</Aviso>
                ) : null}

                {encontradas && encontradas.length > 0 ? (
                    <ul className={styles.resultados}>
                        {encontradas.map((empresa) => (
                            <ResultadoEmpresa
                                key={empresa.empresa_id}
                                empresa={empresa}
                                aoEncaminhar={() => setEncaminhando(empresa)}
                            />
                        ))}
                    </ul>
                ) : null}
            </Cartao>

            {pedidos.isError ? (
                <ErroCarregamento aoTentarNovamente={() => void pedidos.refetch()} />
            ) : (
                <Cartao semEspaco>
                    <Tabela
                        legenda="Pedidos encaminhados"
                        colunas={COLUNAS_PEDIDOS}
                        registros={pedidos.data?.data ?? []}
                        chaveRegistro={(pedido) => pedido.id}
                        total={pedidos.data?.total ?? 0}
                        pagina={pagina.page}
                        porPagina={pagina.rows}
                        carregando={pedidos.isPending || pedidos.isFetching}
                        textoVazio={busca ? "Nenhum pedido encontrado." : "Nenhum pedido encaminhado ainda."}
                        busca={busca}
                        ordenacao={{ coluna: "criado_em", direcao }}
                        aoBuscar={(texto) => {
                            setBusca(texto);
                            setPagina({ ...pagina, page: 1 });
                        }}
                        aoOrdenar={(ordenacao) => setDirecao(ordenacao.direcao)}
                        aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                        aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                        aoAtualizar={() => void pedidos.refetch()}
                    />
                </Cartao>
            )}

            {encaminhando ? (
                <ModalEncaminharPedido
                    empresa={encaminhando}
                    contato={contatoBuscado}
                    aoFechar={() => setEncaminhando(null)}
                />
            ) : null}
        </div>
    );
}
