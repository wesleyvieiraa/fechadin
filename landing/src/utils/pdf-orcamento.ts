import {
    calcularTotalItem,
    type DadosItemOrcamento,
    formatarCentavos,
    formatarNumeroOrcamento,
    formatarQuantidade,
    formatarWaId,
    montarWaId,
} from "@fechadin/shared";

export type ConteudoPdfOrcamento = {
    numero: number;
    prestador: { nome: string; telefone: string; email: string };
    cliente: { nome: string; telefone: string };
    itens: DadosItemOrcamento[];
    desconto_centavos: number;
    validade_dias: number;
    pagamento: string;
    observacoes: string;
};

type Cor = [number, number, number];

const TINTA: Cor = [26, 27, 31];
const TEXTO_SECUNDARIO: Cor = [77, 79, 87];
const AUXILIAR: Cor = [102, 104, 111];
const PICOTE: Cor = [189, 188, 182];
const LINHA: Cor = [230, 229, 225];
const FUNDO_CABECALHO: Cor = [239, 239, 236];
const VERDE: Cor = [39, 112, 63];
const NUMERADOR: Cor = [180, 38, 28];

const MARGEM = 18;
const LARGURA_PAGINA = 210;
const ALTURA_PAGINA = 297;
const LIMITE_CONTEUDO = ALTURA_PAGINA - 28;
const LARGURA_UTIL = LARGURA_PAGINA - MARGEM * 2;
const COLUNA_QUANTIDADE = MARGEM + 104;
const COLUNA_UNITARIO = MARGEM + 140;
const COLUNA_TOTAL = LARGURA_PAGINA - MARGEM;
const LARGURA_DESCRICAO = 98;
const ALTURA_LINHA_TEXTO = 4.6;
const LINHAS_EM_BRANCO = 10;

const FORMATADOR_DATA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

const formatarTelefone = (telefone: string) => (telefone ? formatarWaId(montarWaId(telefone)) : "");

/** Monta o PDF básico do orçamento, com a marca do FechaDin no rodapé; sem itens, sai o modelo em branco. */
export const gerarPdfOrcamento = async (conteudo: ConteudoPdfOrcamento) => {
    const { jsPDF: Documento } = await import("jspdf");
    const documento = new Documento({ unit: "mm", format: "a4" });
    const emBranco = conteudo.itens.length === 0;
    const emitidoEm = new Date();
    const validoAte = new Date(emitidoEm.getTime() + conteudo.validade_dias * 24 * 60 * 60 * 1000);
    let posicao = MARGEM;

    const escrever = (
        texto: string,
        horizontal: number,
        vertical: number,
        opcoes: { cor?: Cor; tamanho?: number; negrito?: boolean; alinhar?: "left" | "right" } = {},
    ) => {
        documento.setFont("helvetica", opcoes.negrito ? "bold" : "normal");
        documento.setFontSize(opcoes.tamanho ?? 10);
        documento.setTextColor(...(opcoes.cor ?? TINTA));
        documento.text(texto, horizontal, vertical, { align: opcoes.alinhar ?? "left" });
    };

    const tracejar = (vertical: number) => {
        documento.setDrawColor(...PICOTE);
        documento.setLineWidth(0.5);
        documento.setLineDashPattern([1.2, 1.6], 0);
        documento.line(MARGEM, vertical, LARGURA_PAGINA - MARGEM, vertical);
        documento.setLineDashPattern([], 0);
    };

    const sublinhar = (vertical: number) => {
        documento.setDrawColor(...LINHA);
        documento.setLineWidth(0.3);
        documento.line(MARGEM, vertical, LARGURA_PAGINA - MARGEM, vertical);
    };

    const escreverCabecalhoTabela = () => {
        documento.setFillColor(...FUNDO_CABECALHO);
        documento.rect(MARGEM, posicao, LARGURA_UTIL, 8, "F");
        escrever("Descrição", MARGEM + 2, posicao + 5.4, { negrito: true, tamanho: 9 });
        escrever("Qtd.", COLUNA_QUANTIDADE, posicao + 5.4, { negrito: true, tamanho: 9 });
        escrever("Valor unit.", COLUNA_UNITARIO, posicao + 5.4, { negrito: true, tamanho: 9, alinhar: "right" });
        escrever("Total", COLUNA_TOTAL - 2, posicao + 5.4, { negrito: true, tamanho: 9, alinhar: "right" });
        posicao += 8;
    };

    const garantirEspaco = (altura: number) => {
        if (posicao + altura <= LIMITE_CONTEUDO) {
            return;
        }

        documento.addPage();
        posicao = MARGEM;
    };

    // Cabeçalho: quem emite e o número.
    const nomePrestador = emBranco ? "Sua empresa" : conteudo.prestador.nome;

    escrever(nomePrestador, MARGEM, posicao + 6, { tamanho: 18, negrito: true });
    escrever("ORÇAMENTO", COLUNA_TOTAL, posicao + 1, { tamanho: 9, negrito: true, cor: AUXILIAR, alinhar: "right" });
    escrever(formatarNumeroOrcamento(conteudo.numero), COLUNA_TOTAL, posicao + 8, {
        tamanho: 16,
        negrito: true,
        cor: NUMERADOR,
        alinhar: "right",
    });

    const contato = emBranco
        ? "Telefone - e-mail - CPF ou CNPJ"
        : [formatarTelefone(conteudo.prestador.telefone), conteudo.prestador.email].filter(Boolean).join(" - ");

    if (contato) {
        escrever(contato, MARGEM, posicao + 13, { cor: TEXTO_SECUNDARIO });
    }

    escrever(
        emBranco ? "Emissão: ___/___/______" : `Emissão: ${FORMATADOR_DATA.format(emitidoEm)}`,
        COLUNA_TOTAL,
        posicao + 14,
        { cor: TEXTO_SECUNDARIO, tamanho: 9, alinhar: "right" },
    );
    escrever(
        emBranco ? "Válido até: ___/___/______" : `Válido até: ${FORMATADOR_DATA.format(validoAte)}`,
        COLUNA_TOTAL,
        posicao + 19,
        { cor: TEXTO_SECUNDARIO, tamanho: 9, alinhar: "right" },
    );
    posicao += 26;
    tracejar(posicao);
    posicao += 8;

    // Cliente.
    escrever("PARA", MARGEM, posicao, { tamanho: 8, negrito: true, cor: AUXILIAR });
    posicao += 5.5;
    escrever(emBranco ? "Nome do cliente: ______________________________" : conteudo.cliente.nome, MARGEM, posicao, {
        tamanho: 12,
        negrito: !emBranco,
    });

    const telefoneCliente = emBranco ? "Telefone: ____________________" : formatarTelefone(conteudo.cliente.telefone);

    if (telefoneCliente) {
        posicao += 5.5;
        escrever(telefoneCliente, MARGEM, posicao, { cor: TEXTO_SECUNDARIO });
    }

    posicao += 9;

    // Itens.
    escreverCabecalhoTabela();

    if (emBranco) {
        for (let i = 0; i < LINHAS_EM_BRANCO; i++) {
            posicao += 9;
            sublinhar(posicao);
        }
    }

    for (const item of conteudo.itens) {
        const linhasDescricao = documento.splitTextToSize(item.descricao, LARGURA_DESCRICAO) as string[];
        const alturaItem = linhasDescricao.length * ALTURA_LINHA_TEXTO + 4;

        if (posicao + alturaItem > LIMITE_CONTEUDO) {
            garantirEspaco(alturaItem + 8);
            escreverCabecalhoTabela();
        }

        const base = posicao + 5.5;

        linhasDescricao.forEach((linha, indice) => {
            escrever(linha, MARGEM + 2, base + indice * ALTURA_LINHA_TEXTO);
        });
        escrever(formatarQuantidade(item.quantidade, item.unidade), COLUNA_QUANTIDADE, base);
        escrever(formatarCentavos(item.valor_unitario_centavos), COLUNA_UNITARIO, base, { alinhar: "right" });
        escrever(formatarCentavos(calcularTotalItem(item)), COLUNA_TOTAL - 2, base, { alinhar: "right" });
        posicao += alturaItem;
        sublinhar(posicao);
    }

    // Totais.
    const subtotalCentavos = conteudo.itens.reduce((soma, item) => soma + calcularTotalItem(item), 0);
    const totalCentavos = Math.max(0, subtotalCentavos - conteudo.desconto_centavos);

    garantirEspaco(30);
    posicao += 7;

    if (conteudo.desconto_centavos > 0) {
        escrever("Subtotal", COLUNA_UNITARIO, posicao, { cor: TEXTO_SECUNDARIO, alinhar: "right" });
        escrever(formatarCentavos(subtotalCentavos), COLUNA_TOTAL - 2, posicao, { alinhar: "right" });
        posicao += 6;
        escrever("Desconto", COLUNA_UNITARIO, posicao, { cor: TEXTO_SECUNDARIO, alinhar: "right" });
        escrever(`- ${formatarCentavos(conteudo.desconto_centavos)}`, COLUNA_TOTAL - 2, posicao, { alinhar: "right" });
        posicao += 8;
    }

    escrever("TOTAL", COLUNA_QUANTIDADE, posicao + 1, { negrito: true });
    escrever(emBranco ? "R$ ____________" : formatarCentavos(totalCentavos), COLUNA_TOTAL - 2, posicao + 1, {
        tamanho: 18,
        negrito: true,
        cor: VERDE,
        alinhar: "right",
    });
    posicao += 12;
    tracejar(posicao);
    posicao += 8;

    // Condições.
    const condicoes = [
        {
            titulo: "PAGAMENTO",
            texto: emBranco ? "______________________________________________" : conteudo.pagamento,
        },
        {
            titulo: "OBSERVAÇÕES",
            texto: emBranco ? "______________________________________________" : conteudo.observacoes,
        },
    ].filter((condicao) => condicao.texto);

    for (const { titulo, texto } of condicoes) {
        const linhas = documento.splitTextToSize(texto, LARGURA_UTIL) as string[];

        garantirEspaco(linhas.length * ALTURA_LINHA_TEXTO + 10);
        escrever(titulo, MARGEM, posicao, { tamanho: 8, negrito: true, cor: AUXILIAR });
        posicao += 5;
        linhas.forEach((linha, indice) => escrever(linha, MARGEM, posicao + indice * ALTURA_LINHA_TEXTO));
        posicao += linhas.length * ALTURA_LINHA_TEXTO + 5;
    }

    if (emBranco) {
        garantirEspaco(24);
        posicao += 14;
        documento.setDrawColor(...TINTA);
        documento.setLineWidth(0.3);
        documento.line(MARGEM, posicao, MARGEM + 80, posicao);
        escrever("Aprovado por (nome e data)", MARGEM, posicao + 5, { tamanho: 9, cor: AUXILIAR });
    }

    // Rodapé em todas as páginas.
    const totalPaginas = documento.getNumberOfPages();

    for (let pagina = 1; pagina <= totalPaginas; pagina++) {
        documento.setPage(pagina);
        escrever(
            "Feito com FechaDin - fechadin.com.br. Orçamento pelo WhatsApp, com a sua marca.",
            MARGEM,
            ALTURA_PAGINA - 12,
            { tamanho: 8, cor: AUXILIAR },
        );
        escrever(`${pagina}/${totalPaginas}`, COLUNA_TOTAL, ALTURA_PAGINA - 12, {
            tamanho: 8,
            cor: AUXILIAR,
            alinhar: "right",
        });
    }

    return documento;
};

/** Gera e baixa o PDF com o nome indicado. */
export const baixarPdfOrcamento = async (conteudo: ConteudoPdfOrcamento, nomeArquivo: string) => {
    const documento = await gerarPdfOrcamento(conteudo);

    documento.save(nomeArquivo);
};
