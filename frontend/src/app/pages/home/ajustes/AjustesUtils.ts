import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    CampoOrcamento,
    ChaveFuncionalidade,
    type ConteudoOrcamento,
    type DadosEmpresa,
    type DadosTemplate,
    extrairDiaBrasilia,
    FonteTemplate,
    formatarWaId,
    FormatoPdf,
    LayoutTemplate,
    montarEndereco,
    PapelUsuario,
    type TemplateEmpresa,
    type UsuarioLogado,
} from "@fechadin/shared";

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

export const LAYOUTS = [
    { valor: LayoutTemplate.MODERNO, rotulo: "Moderno" },
    { valor: LayoutTemplate.CLASSICO, rotulo: "Clássico" },
    { valor: LayoutTemplate.MINIMALISTA, rotulo: "Minimalista" },
    { valor: LayoutTemplate.CATALOGO, rotulo: "Catálogo" },
];

export const FONTES = [
    { valor: FonteTemplate.MODERNA, rotulo: "Moderna" },
    { valor: FonteTemplate.CLASSICA, rotulo: "Clássica" },
    { valor: FonteTemplate.FORTE, rotulo: "Forte" },
];

export const FORMATOS = [
    { valor: FormatoPdf.A4, rotulo: "Folha A4" },
    { valor: FormatoPdf.CELULAR, rotulo: "Celular" },
];

export const CAMPOS = [
    { valor: CampoOrcamento.DOCUMENTO_CLIENTE, rotulo: "CPF ou CNPJ do cliente" },
    { valor: CampoOrcamento.VALIDADE, rotulo: "Validade" },
    { valor: CampoOrcamento.PAGAMENTO, rotulo: "Forma de pagamento" },
    { valor: CampoOrcamento.OBSERVACOES, rotulo: "Observações" },
    { valor: CampoOrcamento.ASSINATURA, rotulo: "Linhas para assinatura" },
];

const ordenarCampos = (visiveis: CampoOrcamento[]): CampoOrcamento[] => {
    return CAMPOS.map(({ valor }) => valor).filter((valor) => visiveis.includes(valor));
};

/** Inclui ou tira o campo, mantendo a ordem de `CAMPOS`. */
export const alternarCampo = (visiveis: CampoOrcamento[], campo: CampoOrcamento): CampoOrcamento[] => {
    return ordenarCampos(
        visiveis.includes(campo) ? visiveis.filter((visivel) => visivel !== campo) : [...visiveis, campo],
    );
};

export const montarValores = (template: TemplateEmpresa): DadosTemplate => ({
    layout: template.layout,
    cor_principal: template.cor_principal,
    cor_secundaria: template.cor_secundaria,
    fonte: template.fonte,
    campos_visiveis: ordenarCampos(template.campos_visiveis),
    formato_envio: template.formato_envio,
});

const criarItem = (descricao: string, quantidade: number, unidade: string, valorCentavos: number) => ({
    descricao,
    quantidade,
    unidade,
    valor_unitario_centavos: valorCentavos,
    total_centavos: quantidade * valorCentavos,
});

const ITENS_EXEMPLO = [
    criarItem("Armário planejado", 3, "m", 130_000),
    criarItem("Ferragens com amortecimento", 1, "", 45_000),
    criarItem("Instalação", 1, "", 65_000),
];

const DESCONTO_EXEMPLO_CENTAVOS = 15_000;

/** Orçamento fictício com os dados de verdade da empresa; no catálogo, as fotos só deixam caber dois itens. */
export const montarExemplo = (empresa: DadosEmpresa, emissao: Date, layout: LayoutTemplate): ConteudoOrcamento => {
    const validadeDias = empresa.validade_padrao_dias ?? 15;
    const itens = layout === LayoutTemplate.CATALOGO ? ITENS_EXEMPLO.slice(0, 2) : ITENS_EXEMPLO;
    const subtotalCentavos = itens.reduce((soma, { total_centavos }) => soma + total_centavos, 0);
    const totalCentavos = subtotalCentavos - DESCONTO_EXEMPLO_CENTAVOS;

    return {
        numero: 123,
        versao: 1,
        emitido_em: emissao.toISOString(),
        valido_ate: new Date(emissao.getTime() + validadeDias * MILISSEGUNDOS_POR_DIA).toISOString(),
        empresa: {
            nome: empresa.nome,
            documento: empresa.documento,
            telefone: empresa.telefone,
            email: empresa.email,
            endereco: montarEndereco(empresa),
        },
        cliente: {
            nome: "Ana Paula Ribeiro",
            telefone: "42999990000",
            email: null,
            documento: "12345678909",
        },
        itens,
        subtotal_centavos: subtotalCentavos,
        desconto_centavos: DESCONTO_EXEMPLO_CENTAVOS,
        total_centavos: totalCentavos,
        pagamento: "50% de sinal e 50% na entrega",
        parcelamento: null,
        observacoes: empresa.observacoes_padrao ?? "Material incluso. Garantia de 90 dias.",
    };
};

const desenharFoto = (cor: string): string => {
    const desenho = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 62 46">',
        `<path fill="${cor}" d="M0 0h62v46H0z"/>`,
        '<path fill="#fff" fill-opacity=".6" d="m12 34 12-14 9 10 5-5 12 9z"/>',
        '<circle cx="42" cy="15" r="4" fill="#fff" fill-opacity=".6"/></svg>',
    ].join("");

    return `data:image/svg+xml,${encodeURIComponent(desenho)}`;
};

/** Fotos de exemplo do layout de catálogo, pela posição do item. */
export const FOTOS_EXEMPLO: Record<number, string> = {
    0: desenharFoto("#c9b49a"),
    1: desenharFoto("#a9b2c4"),
};

/** "fechadin-dados-2026-12-16.zip", com o dia de Brasília. */
export const montarNomeExportacao = (agora: Date): string => `fechadin-dados-${extrairDiaBrasilia(agora)}.zip`;

/** Linha que abre uma tela dos ajustes; as partes vazias não aparecem. */
export type LinhaAjuste = { para: string; rotulo: string; partes: (string | number | null | undefined | false)[] };

export const montarLinhasConta = ({ papel, plano_nome, funcionalidades }: UsuarioLogado): LinhaAjuste[] => [
    ...(funcionalidades.includes(ChaveFuncionalidade.CATALOGO_IA)
        ? [{ para: "/catalogo", rotulo: "Catálogo", partes: ["Seus serviços, produtos e preços"] }]
        : []),
    ...(papel === PapelUsuario.DONO
        ? [
              ...(funcionalidades.includes(ChaveFuncionalidade.LINK_PAGAMENTO)
                  ? [
                        {
                            para: "/ajustes/recebimentos",
                            rotulo: "Receber pelo link",
                            partes: ["Conta, saldo e transferências"],
                        },
                    ]
                  : []),
              { para: "/ajustes/assinatura", rotulo: "Plano e faturas", partes: [`Plano ${plano_nome}`] },
          ]
        : []),
    { para: "/ajustes/privacidade", rotulo: "Privacidade", partes: ["Baixar meus dados ou excluir a conta"] },
];

/** Linhas da seção "Dados da empresa", cada uma com a tela que a edita. */
export const montarLinhasEmpresa = (empresa: DadosEmpresa): LinhaAjuste[] => [
    {
        para: "/ajustes/empresa",
        rotulo: "Nome e documento",
        partes: [empresa.nome, empresa.documento && aplicarMascaraDocumento(empresa.documento)],
    },
    {
        para: "/ajustes/contato",
        rotulo: "Contato e endereço",
        partes: [
            [empresa.cidade, empresa.uf].filter(Boolean).join(", "),
            empresa.telefone ? aplicarMascaraTelefone(empresa.telefone) : formatarWaId(empresa.wa_id),
        ],
    },
    {
        para: "/ajustes/condicoes",
        rotulo: "Validade e observações",
        partes: [
            empresa.validade_padrao_dias ? `Válido por ${empresa.validade_padrao_dias} dias` : "Ainda não preenchido",
            empresa.observacoes_padrao && "Com observações",
        ],
    },
];
