import { formatarCentavos } from "@fechadin/shared";
import { BadgeDollarSign, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import CampoDecimal from "../../../components/CampoDecimal";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import CartaoIndicador from "../../../components/CartaoIndicador";
import Modal from "../../../components/Modal";
import Tabela, { type ColunaTabela, type OrdenacaoTabela } from "../../../components/Tabela";
import styles from "../../../styles/ComponentesPage.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";

type ClienteExemplo = { id: string; nome: string; plano: string; em_atraso: boolean; valor_centavos: number };

const NOMES = ["Silva Reformas", "Marcenaria Vila Rica", "Elétrica Mendes", "Pinturas Costa", "Gesso e Forro Antunes"];

const CLIENTES: ClienteExemplo[] = Array.from({ length: 40 }, (_, indice) => ({
    id: String(indice + 1),
    nome: `${NOMES[indice % NOMES.length]} ${indice + 1}`,
    plano: indice % 2 === 0 ? "Profissional" : "Essencial",
    em_atraso: indice % 4 === 3,
    valor_centavos: indice % 2 === 0 ? 7990 : 3990,
}));

/** Catálogo visual dos componentes com dados de exemplo. A rota só existe em desenvolvimento. */
export default function ComponentesPage() {
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(15);
    const [ordenacao, setOrdenacao] = useState<OrdenacaoTabela>({ coluna: "nome", direcao: "asc" });
    const [carregando, setCarregando] = useState(false);
    const [modalAberto, setModalAberto] = useState(false);
    const formulario = useForm({
        defaultValues: { nome: "", senha: "", preco: 0.125 as number | null, observacao: "" },
    });

    const filtrados = CLIENTES.filter((cliente) => cliente.nome.toLowerCase().includes(busca.toLowerCase())).sort(
        (primeiro, segundo) => {
            const comparacao =
                ordenacao.coluna === "valor"
                    ? primeiro.valor_centavos - segundo.valor_centavos
                    : primeiro.nome.localeCompare(segundo.nome, "pt-BR", { numeric: true });

            return ordenacao.direcao === "asc" ? comparacao : -comparacao;
        },
    );

    const excluir = async (cliente: ClienteExemplo) => {
        const confirmado = await confirmar({
            titulo: `Excluir ${cliente.nome}?`,
            mensagem: "Não dá para desfazer.",
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            alertaSucesso("Exemplo: nada foi excluído.");
        }
    };

    const colunas: ColunaTabela<ClienteExemplo>[] = [
        { chave: "nome", titulo: "Cliente", ordenavel: true, renderizar: (cliente) => <b>{cliente.nome}</b> },
        { chave: "plano", titulo: "Plano", renderizar: (cliente) => cliente.plano },
        {
            chave: "situacao",
            titulo: "Situação",
            renderizar: (cliente) =>
                cliente.em_atraso ? (
                    <Carimbo rotulo="Em atraso" variante="erro" />
                ) : (
                    <Carimbo rotulo="Ativa" variante="sucesso" />
                ),
        },
        {
            chave: "valor",
            titulo: "Valor",
            ordenavel: true,
            alinhamento: "direita",
            renderizar: (cliente) => formatarCentavos(cliente.valor_centavos),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (cliente) => (
                <span className={styles.opcoes}>
                    <BotaoIcone rotulo={`Editar ${cliente.nome}`} onClick={() => setModalAberto(true)}>
                        <Pencil size={18} aria-hidden="true" />
                    </BotaoIcone>
                    <BotaoIcone
                        rotulo={`Excluir ${cliente.nome}`}
                        variante="perigo"
                        onClick={() => void excluir(cliente)}
                    >
                        <Trash2 size={18} aria-hidden="true" />
                    </BotaoIcone>
                </span>
            ),
        },
    ];

    return (
        <>
            <Aviso variante="alerta">
                Catálogo de componentes com dados de exemplo. Só aparece em desenvolvimento.
            </Aviso>

            <div className={styles.grade}>
                <CartaoIndicador
                    rotulo="MRR"
                    valor="R$ 18.640,00"
                    detalhe="Valor de exemplo"
                    icone={BadgeDollarSign}
                    dinheiro
                />
                <CartaoIndicador rotulo="Assinantes ativos" valor="312" detalhe="Valor de exemplo" icone={Users} />
            </div>

            <Cartao titulo="Botões">
                <div className={styles.linha}>
                    <Botao>Salvar</Botao>
                    <Botao variante="dinheiro">Marcar como pago</Botao>
                    <Botao variante="secundario">Voltar</Botao>
                    <Botao variante="perigo">Bloquear</Botao>
                    <Botao variante="texto">Ver detalhes</Botao>
                    <Botao carregando>Salvando</Botao>
                </div>
            </Cartao>

            <Cartao titulo="Carimbos e avisos">
                <div className={styles.pilha}>
                    <div className={styles.linha}>
                        <Carimbo rotulo="Rascunho" />
                        <Carimbo rotulo="Enviado" variante="marca" />
                        <Carimbo rotulo="Pago" variante="sucesso" />
                        <Carimbo rotulo="Aguardando" variante="alerta" />
                        <Carimbo rotulo="Expirado" variante="erro" />
                    </div>
                    <Aviso variante="sucesso">Plano salvo.</Aviso>
                    <Aviso variante="erro">Não foi possível salvar. Tente novamente.</Aviso>
                </div>
            </Cartao>

            <Cartao titulo="Campos">
                <div className={styles.grade}>
                    <CampoTexto
                        controle={formulario.control}
                        nome="nome"
                        rotulo="Nome"
                        placeholder="Profissional"
                        textoApoio="Aparece na página de planos."
                    />
                    <CampoTexto controle={formulario.control} nome="senha" rotulo="Senha" tipo="password" />
                    <CampoDecimal
                        controle={formulario.control}
                        nome="preco"
                        rotulo="Preço por 1M de tokens"
                        prefixo="US$"
                        casas={6}
                    />
                </div>
                <CampoTextoLongo
                    controle={formulario.control}
                    nome="observacao"
                    rotulo="Instruções"
                    textoApoio="Com monoespacado, para prompts."
                    monoespacado
                />
            </Cartao>

            <Cartao titulo="Tabela" semEspaco>
                <Tabela
                    legenda="Clientes de exemplo"
                    colunas={colunas}
                    registros={filtrados.slice((pagina - 1) * porPagina, pagina * porPagina)}
                    chaveRegistro={(cliente) => cliente.id}
                    total={filtrados.length}
                    pagina={pagina}
                    porPagina={porPagina}
                    carregando={carregando}
                    busca={busca}
                    ordenacao={ordenacao}
                    acoesCabecalho={
                        <Botao onClick={() => setModalAberto(true)}>
                            <Plus size={18} aria-hidden="true" />
                            Novo
                        </Botao>
                    }
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina(1);
                    }}
                    aoOrdenar={setOrdenacao}
                    aoMudarPagina={setPagina}
                    aoMudarPorPagina={(quantidade) => {
                        setPorPagina(quantidade);
                        setPagina(1);
                    }}
                    aoAtualizar={() => {
                        setCarregando(true);
                        setTimeout(() => setCarregando(false), 1000);
                    }}
                />
            </Cartao>

            {modalAberto ? (
                <Modal
                    titulo="Editar cliente"
                    aoFechar={() => setModalAberto(false)}
                    rodape={
                        <>
                            <Botao variante="secundario" onClick={() => setModalAberto(false)}>
                                Cancelar
                            </Botao>
                            <Botao onClick={() => setModalAberto(false)}>Salvar</Botao>
                        </>
                    }
                >
                    <CampoTexto controle={formulario.control} nome="nome" rotulo="Nome" />
                </Modal>
            ) : null}
        </>
    );
}
