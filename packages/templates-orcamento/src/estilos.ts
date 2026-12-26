import { FormatoPdf } from "@fechadin/shared";

import { calcularAlturaUtil, MEDIDAS_FOLHA } from "./folhas";

/** Muda só o que não cabe na folha de celular; vem depois dos layouts para valer sobre eles. */
const ESTILOS_CELULAR = `
.orc-celular { font-size: 12.5pt; }
.orc-celular .orc-corpo { gap: 6mm; padding: 6mm 7mm 8mm; }
.orc-celular .orc-topo { flex-direction: column; align-items: stretch; gap: 4mm; padding: 7mm; }
.orc-celular .orc-marca { flex-direction: column; align-items: flex-start; gap: 3mm; }
.orc-celular .orc-logo { max-width: 50mm; max-height: 20mm; }
.orc-celular .orc-empresa { font-size: 19pt; }
.orc-celular .orc-contato { font-size: 11pt; }
.orc-celular .orc-ladodireito { text-align: left; }
.orc-celular .orc-identificacao { display: flex; align-items: baseline; justify-content: space-between; gap: 4mm; text-align: left; }
.orc-celular .orc-identificacao h1 { font-size: 13pt; }
.orc-celular .orc-rotulo { font-size: 11pt; }
.orc-celular .orc-destaque { font-size: 15pt; }
.orc-celular .orc-dados { flex-direction: column; gap: 3mm; }
.orc-celular .orc-datas { text-align: left; }
.orc-celular .orc-item { flex-direction: column; align-items: stretch; gap: 2mm; }
.orc-celular .orc-item-descricao { font-size: 13pt; }
.orc-celular .orc-item-conta { margin-top: 0.5mm; font-size: 11.5pt; }
.orc-celular .orc-item .orc-valor { font-size: 15pt; }
.orc-celular .orc-totais { align-self: stretch; width: auto; }
.orc-celular .orc-totais .orc-total { font-size: 19pt; }
.orc-celular .orc-total dt { font-size: 14pt; }
.orc-celular .orc-assinaturas { flex-direction: column; gap: 18mm; margin-top: 16mm; }
.orc-celular .orc-assinaturas p { flex: none; font-size: 11pt; }
.orc-celular .orc-marca-dagua span { font-size: 46pt; }

.orc-celular.orc-moderno .orc-item { padding: 4mm; }
.orc-celular.orc-moderno .orc-total { padding: 3.5mm 4mm; }
.orc-celular.orc-classico .orc-topo, .orc-celular.orc-catalogo .orc-topo { margin: 0 7mm; padding: 7mm 0 5mm; }
.orc-celular.orc-classico .orc-item, .orc-celular.orc-minimalista .orc-item { padding-bottom: 3mm; border-bottom: 0.3mm solid #bdbcb6; }
.orc-celular.orc-minimalista .orc-topo { padding: 10mm 9mm 4mm; }
.orc-celular.orc-minimalista .orc-corpo { gap: 7mm; padding: 4mm 9mm 8mm; }
.orc-celular.orc-catalogo .orc-foto { width: 100%; height: auto; max-height: 110mm; }
`;

/**
 * Folha de estilo do orçamento, igual na tela e no PDF. Quem renderiza precisa carregar a fonte `familia`.
 * Usa as variáveis de cor definidas em `TemplateOrcamento`; sem `--orc-secundaria`, valem os tons neutros.
 * No PDF, `@page` cria a margem das páginas seguintes; a primeira começa colada no topo por causa da faixa.
 */
export const montarEstilos = (familia: string, formato: FormatoPdf): string => {
    const folha = MEDIDAS_FOLHA[formato];

    return `
@page { size: ${folha.largura}mm ${folha.altura}mm; margin: ${folha.margem_topo}mm 0 ${folha.margem_base}mm; @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 400 9pt '${familia}', sans-serif; color: #66686f; padding-right: ${folha.margem_lateral}mm; } }
@page :first { margin-top: 0; }
.orc { position: relative; box-sizing: border-box; width: ${folha.largura}mm; background: #ffffff; color: #1a1b1f; font: 400 11.5pt/1.4 '${familia}', sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; overflow-wrap: anywhere; }
.orc *, .orc *::before, .orc *::after { box-sizing: border-box; }
.orc p, .orc h1, .orc h2, .orc table, .orc ul, .orc dl, .orc dd { margin: 0; padding: 0; }
.orc ul { list-style: none; }
.orc-corpo { position: relative; display: flex; flex-direction: column; gap: 7mm; padding: 8mm 14mm 10mm; }
.orc-topo { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8mm; padding: 12mm 14mm 6mm; }
.orc-marca { display: flex; align-items: center; gap: 5mm; min-width: 0; }
.orc-logo { flex-shrink: 0; max-width: 46mm; max-height: 22mm; object-fit: contain; }
.orc-empresa { font-size: 18pt; font-weight: 700; line-height: 1.15; }
.orc-contato { font-size: 10pt; line-height: 1.45; }
.orc-identificacao { flex-shrink: 0; text-align: right; }
.orc-identificacao h1 { font-size: 11pt; font-weight: 500; }
.orc-numero { font-size: 17pt; font-weight: 700; white-space: nowrap; }
.orc-dados { display: flex; justify-content: space-between; gap: 8mm; }
.orc-rotulo { font-size: 10pt; font-weight: 600; color: #66686f; }
.orc-destaque { font-size: 13.5pt; font-weight: 600; }
.orc-datas { flex-shrink: 0; text-align: right; }
.orc-tabela { width: 100%; border-collapse: collapse; }
.orc-tabela th { padding: 2.5mm 2mm; font-size: 10pt; font-weight: 600; text-align: left; }
.orc-tabela td { padding: 3mm 2mm; border-bottom: 0.3mm solid #e6e5e1; vertical-align: top; }
.orc-tabela tr { break-inside: avoid; }
.orc .orc-valor { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.orc-itens { display: flex; flex-direction: column; gap: 3mm; }
.orc-item { display: flex; align-items: center; justify-content: space-between; gap: 6mm; break-inside: avoid; }
.orc-item-texto { flex: 1; min-width: 0; }
.orc-item-descricao { font-weight: 600; white-space: pre-line; }
.orc-item-conta { font-size: 10pt; color: #4d4f57; }
.orc-item .orc-valor { font-size: 12.5pt; font-weight: 600; }
.orc-valor-cheio { margin-right: 1.5mm; font-size: 0.78em; font-weight: 400; opacity: 0.72; text-decoration-thickness: 0.2mm; }
.orc-valor-final { font-weight: 700; }
.orc-tabela .orc-valor-cheio { display: block; margin-right: 0; }
.orc-totais { align-self: flex-end; width: 84mm; break-inside: avoid; }
.orc-totais div { display: flex; align-items: baseline; justify-content: space-between; gap: 4mm; padding: 1.2mm 0; }
.orc-totais .orc-total { font-size: 18pt; font-weight: 700; }
.orc-total dt { font-size: 13pt; }
.orc-condicoes { display: flex; flex-direction: column; gap: 4mm; }
.orc-condicoes section { break-inside: avoid; }
.orc-condicoes p { white-space: pre-line; }
.orc-assinaturas { display: flex; gap: 14mm; margin-top: 12mm; break-inside: avoid; }
.orc .orc-assinaturas p { flex: 1; min-width: 0; padding-top: 2mm; border-top: 0.3mm solid #1a1b1f; font-size: 10pt; text-align: center; }
.orc-marca-dagua { position: absolute; inset: 0; z-index: 1; display: flex; align-items: center; justify-content: center; overflow: hidden; pointer-events: none; }
.orc-marca-dagua span { font-size: 86pt; font-weight: 700; color: #1a1b1f; opacity: 0.07; transform: rotate(-32deg); white-space: nowrap; }
.orc-assinatura { font-size: 10pt; color: #66686f; text-align: center; break-inside: avoid; }
@media print { .orc-marca-dagua { position: fixed; height: ${calcularAlturaUtil(folha)}mm; } }

.orc-moderno .orc-topo { padding: 11mm 14mm; color: var(--orc-sobre-cor); background: var(--orc-cor); }
.orc-moderno .orc-logo { padding: 2mm; border-radius: 2.5mm; background: #ffffff; }
.orc-moderno .orc-item { padding: 4mm 5mm; border-radius: 2.5mm; color: var(--orc-sobre-secundaria, inherit); background: var(--orc-secundaria, #f5f5f3); }
.orc-moderno .orc-item-conta { color: var(--orc-sobre-secundaria, #4d4f57); }
.orc-moderno .orc-total { margin-top: 2mm; padding: 3.5mm 5mm; border-radius: 2.5mm; color: var(--orc-sobre-cor); background: var(--orc-cor); }

.orc-classico .orc-topo { align-items: flex-start; margin: 0 14mm; padding: 12mm 0 6mm; border-bottom: 0.6mm solid var(--orc-cor); }
.orc-classico .orc-ladodireito { text-align: right; }
.orc-classico .orc-tabela { border: 0.3mm solid #bdbcb6; }
.orc-classico .orc-tabela th { color: var(--orc-sobre-cor); background: var(--orc-cor); }
.orc-classico .orc-tabela th, .orc-classico .orc-tabela td { border: 0.3mm solid #bdbcb6; }
.orc-classico .orc-total { margin-top: 1mm; padding: 2mm 3mm; border-top: 0.6mm solid var(--orc-cor); color: var(--orc-sobre-secundaria, inherit); background: var(--orc-secundaria, transparent); }

.orc-minimalista .orc-topo { align-items: flex-start; padding: 18mm 22mm 8mm; }
.orc-minimalista .orc-corpo { gap: 11mm; padding: 6mm 22mm 12mm; }
.orc-minimalista .orc-empresa { font-size: 15pt; font-weight: 600; }
.orc-minimalista .orc-numero { font-weight: 500; }
.orc-minimalista .orc-detalhe { width: 18mm; height: 1.2mm; background: var(--orc-cor); }
.orc-minimalista .orc-tabela th { padding-left: 0; border-bottom: 0.6mm solid var(--orc-secundaria, #e6e5e1); color: #66686f; }
.orc-minimalista .orc-tabela td { padding: 4mm 2mm 4mm 0; }
.orc-minimalista .orc-tabela .orc-valor { padding-left: 4mm; }
.orc-minimalista .orc-tabela .orc-valor:last-child { padding-right: 0; }

.orc-catalogo .orc-topo { margin: 0 14mm; padding: 12mm 0 5mm; border-bottom: 0.8mm solid var(--orc-cor); }
.orc-catalogo .orc-itens { gap: 6mm; }
.orc-catalogo .orc-item { align-items: flex-start; padding-bottom: 6mm; border-bottom: 0.3mm solid #e6e5e1; }
.orc-catalogo .orc-foto { flex-shrink: 0; width: 62mm; height: 46mm; border-radius: 2.5mm; object-fit: cover; }
.orc-catalogo .orc-total { margin-top: 1mm; padding: 2.5mm 4mm; border-radius: 2.5mm; color: var(--orc-sobre-secundaria, inherit); background: var(--orc-secundaria, transparent); }
.orc-catalogo .orc-item-descricao { font-size: 13pt; }
.orc-catalogo .orc-item-conta { margin-top: 1.5mm; font-size: 11pt; }
${formato === FormatoPdf.CELULAR ? ESTILOS_CELULAR : ""}`;
};
