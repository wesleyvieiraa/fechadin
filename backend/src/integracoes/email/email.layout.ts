const ENTIDADES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escaparHtml = (texto: string) => texto.replace(/[&<>"']/g, (caractere) => ENTIDADES[caractere]!);

type ConteudoEmail = {
    titulo: string;
    paragrafos: string[];
    /** Trecho grande entre o título e os parágrafos, como um código. */
    destaque?: string;
};

/** Monta as versões em HTML e em texto com a marca; todo conteúdo é escapado no HTML. */
export const montarCorpo = ({ titulo, paragrafos, destaque }: ConteudoEmail) => {
    const blocoDestaque = destaque
        ? `<p style="margin:0 0 24px;padding:16px;border-radius:12px;background:#efefec;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px">${escaparHtml(destaque)}</p>`
        : "";
    const blocosTexto = paragrafos.map((paragrafo) => `<p style="margin:0 0 16px">${escaparHtml(paragrafo)}</p>`);

    const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#efefec;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1b1f">
<div style="max-width:480px;margin:0 auto;border-radius:16px;overflow:hidden;background:#ffffff">
<div style="padding:20px 24px;background:#2b2d33;color:#ffffff;font-size:20px;font-weight:800">FechaDin</div>
<div style="padding:24px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2">${escaparHtml(titulo)}</h1>
${blocoDestaque}
${blocosTexto.join("\n")}
</div>
</div>
</body>
</html>`;

    return { html, texto: [titulo, destaque, ...paragrafos].filter(Boolean).join("\n\n") };
};
