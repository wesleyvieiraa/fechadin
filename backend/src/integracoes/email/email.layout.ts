import { env } from "../../config/env";
import type { MensagemEmail } from "./email";
import { ALTURA_LOGO, CID_LOGO, LARGURA_LOGO, LOGO_PNG } from "./email.logo";

const COR = {
    primaria: "#2b2d33",
    fundo: "#efefec",
    superficie: "#ffffff",
    superficieSuave: "#f7f7f5",
    texto: "#1a1b1f",
    textoSecundario: "#4d4f57",
    textoAuxiliar: "#66686f",
    borda: "#d8d7d2",
    linha: "#e6e5e1",
    picote: "#bdbcb6",
};

const FONTE_TEXTO = "Barlow,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FONTE_TITULO = `'Bricolage Grotesque',${FONTE_TEXTO}`;

const RODAPE = "E-mail automático do FechaDin. As respostas a este endereço não são lidas.";

/** Caracteres invisíveis depois da prévia, para a caixa de entrada não completá-la com o começo do corpo. */
const PREENCHIMENTO_PREVIA = "&#847;&zwnj;&nbsp;".repeat(80);

const ENTIDADES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escaparHtml = (texto: string) => texto.replace(/[&<>"']/g, (caractere) => ENTIDADES[caractere]!);

export type ConteudoEmail = {
    /** Frase que a caixa de entrada mostra ao lado do assunto. */
    previa: string;
    titulo: string;
    paragrafos: string[];
    /** Código em destaque, fácil de selecionar e copiar. */
    codigo?: string;
    /** Linhas de rótulo e valor; quebras de linha do valor são mantidas. */
    detalhes?: { rotulo: string; valor: string }[];
    botao?: { texto: string; url: string };
    /** Texto menor no fim, separado pelo picote. */
    observacao?: string;
};

const montarParagrafo = (texto: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${COR.textoSecundario}">${escaparHtml(texto)}</p>`;

const montarCodigo = (codigo: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;border-collapse:separate">
<tr><td align="center" bgcolor="${COR.superficieSuave}" style="padding:22px 12px;border:2px dashed ${COR.picote};border-radius:12px;background:${COR.superficieSuave};font-family:${FONTE_TITULO};font-size:36px;line-height:1.1;font-weight:800;letter-spacing:8px;text-indent:8px;color:${COR.texto}">${escaparHtml(codigo)}</td></tr>
</table>`;

const montarDetalhes = (detalhes: { rotulo: string; valor: string }[]) => {
    const linhas = detalhes.map(({ rotulo, valor }, i) => {
        const borda = i > 0 ? `border-top:1px solid ${COR.linha};` : "";

        return `<tr><td style="${borda}padding:14px 18px;font-family:${FONTE_TEXTO}">
<div style="margin:0 0 2px;font-size:14px;line-height:1.4;color:${COR.textoAuxiliar}">${escaparHtml(rotulo)}</div>
<div style="font-size:16px;line-height:1.5;font-weight:600;color:${COR.texto};word-break:break-word">${escaparHtml(valor).replace(/\r?\n/g, "<br>")}</div>
</td></tr>`;
    });

    return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COR.superficieSuave}" style="margin:8px 0 24px;border:1px solid ${COR.borda};border-radius:12px;border-collapse:separate;background:${COR.superficieSuave}">
${linhas.join("\n")}
</table>`;
};

/** O fundo fica na célula e no link: o Outlook ignora o espaçamento interno do link. */
const montarBotao = ({ texto, url }: { texto: string; url: string }) => `
<table role="presentation" class="botao" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;border-collapse:separate">
<tr><td align="center" bgcolor="${COR.primaria}" style="border-radius:12px;background:${COR.primaria};mso-padding-alt:15px 28px">
<a href="${escaparHtml(url)}" target="_blank" style="display:block;padding:15px 28px;border-radius:12px;font-family:${FONTE_TEXTO};font-size:16px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none">${escaparHtml(texto)}</a>
</td></tr>
</table>`;

const montarObservacao = (observacao: string) => `
<tr><td style="padding:0 32px" class="lateral"><div style="border-top:2px dashed ${COR.picote};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td class="lateral" style="padding:18px 32px 26px;font-family:${FONTE_TEXTO};font-size:14px;line-height:1.5;color:${COR.textoAuxiliar}">${escaparHtml(observacao)}</td></tr>`;

const montarHtml = ({ previa, titulo, paragrafos, codigo, detalhes, botao, observacao }: ConteudoEmail) => {
    const site = new URL(env.LANDING_URL);

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<title>${escaparHtml(titulo)}</title>
<style>
:root { color-scheme: light only; }
@media (max-width: 480px) {
.pagina { padding: 16px 10px 28px !important; }
.lateral { padding-left: 22px !important; padding-right: 22px !important; }
.botao { width: 100% !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background:${COR.fundo};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${COR.fundo};mso-hide:all">${escaparHtml(previa)}${PREENCHIMENTO_PREVIA}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COR.fundo}" style="background:${COR.fundo}">
<tr><td align="center" class="pagina" style="padding:36px 16px 44px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COR.superficie}" style="max-width:560px;border:1px solid ${COR.borda};border-radius:16px;border-collapse:separate;overflow:hidden;background:${COR.superficie};text-align:left">
<tr><td class="lateral" bgcolor="${COR.primaria}" style="padding:22px 32px;border-radius:15px 15px 0 0;background:${COR.primaria}">
<img src="cid:${CID_LOGO}" width="${LARGURA_LOGO}" height="${ALTURA_LOGO}" alt="FechaDin" style="display:block;border:0;font-family:${FONTE_TITULO};font-size:22px;font-weight:800;color:#ffffff">
</td></tr>
<tr><td class="lateral" style="padding:32px 32px 24px;font-family:${FONTE_TEXTO}">
<h1 style="margin:0 0 14px;font-family:${FONTE_TITULO};font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;color:${COR.texto}">${escaparHtml(titulo)}</h1>
${paragrafos.map(montarParagrafo).join("\n")}
${codigo ? montarCodigo(codigo) : ""}
${detalhes?.length ? montarDetalhes(detalhes) : ""}
${botao ? montarBotao(botao) : ""}
</td></tr>
${observacao ? montarObservacao(observacao) : ""}
</table>
<!--[if mso]></td></tr></table><![endif]-->
<div style="max-width:560px;margin:0 auto;padding:22px 16px 0;font-family:${FONTE_TEXTO};font-size:13px;line-height:1.6;color:${COR.textoAuxiliar};text-align:center">
<strong style="font-size:14px;color:${COR.texto}">Do orçamento ao dinheiro no bolso.</strong><br>
<a href="${escaparHtml(site.href)}" target="_blank" style="color:${COR.textoSecundario};text-decoration:underline">${escaparHtml(site.host)}</a><br>
${RODAPE}
</div>
</td></tr>
</table>
</body>
</html>`;
};

const montarTexto = ({ titulo, paragrafos, codigo, detalhes = [], botao, observacao }: ConteudoEmail) => {
    const linhasDetalhes = detalhes.map(({ rotulo, valor }) => `${rotulo}: ${valor}`).join("\n");
    const linhaBotao = botao && `${botao.texto}: ${botao.url}`;

    return [titulo, ...paragrafos, codigo, linhasDetalhes, linhaBotao, observacao, `--\n${RODAPE}`]
        .filter(Boolean)
        .join("\n\n");
};

/** Monta as versões em HTML e em texto com a marca, e o logo que o HTML usa; todo conteúdo é escapado no HTML. */
export const montarCorpo = (conteudo: ConteudoEmail): Pick<MensagemEmail, "html" | "texto" | "imagens"> => ({
    html: montarHtml(conteudo),
    texto: montarTexto(conteudo),
    imagens: [{ cid: CID_LOGO, nome: "fechadin.png", conteudo: LOGO_PNG }],
});
