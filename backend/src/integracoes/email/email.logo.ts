/** Identificador usado no `src="cid:..."` do HTML. */
export const CID_LOGO = "logo@fechadin";

/** Tamanho de exibição; o arquivo tem o dobro, para telas de alta densidade. */
export const LARGURA_LOGO = 148;
export const ALTURA_LOGO = 32;

/**
 * `docs/marca/logotipo-tema-escuro.svg` em PNG, porque Gmail e Outlook não mostram SVG. O fundo grafite faz parte da
 * imagem: o logo continua legível quando o aplicativo de e-mail inverte as cores no tema escuro.
 */
export const LOGO_PNG = Buffer.from(
    [
        "iVBORw0KGgoAAAANSUhEUgAAAScAAABACAMAAABvAkElAAADAFBMVEX///8tLzVxc3dVV1t/gYTw8fGNj5IrLTPyax2qq61pam+l",
        "pqiwsLPi4+O7vL5WV1xJS1Do6OkxMzmtrrAvMTeEhYmwsbPIycv+/v7BwsOTlJfc3d77+/tiZGiIio1NTlMsLjTY2dpzdHhHSU/n",
        "Zx5KTFEyNDr29vf39/dRUlecnZ9hYmdmZ2vu7u/9/f10dXn19fZZOy7U1dZ6fH/j4+QuMDb8/PxoaW47PUN+gIM0Njzw8PAtLTJN",
        "Ny/s7O2Ki4+kpafe3t8/QUfg4OGRkpVDRErl5ebfZR3r6+upqqxPUVZBQ0h5en5bXGHHx8k0Njuam56mp6r09PRjZWn5+fnMzM6V",
        "lpmFhorLy82vr7JSVFk1Nz1tbnNGSE2dnqHV1dfwaR05O0BrbXG+vsDFxse2t7mGh4tcXWLoaB49P0Q4MTFkZWtfYGX6+vuYmZyb",
        "nJ82OD7y8vO6u736+vqhoqXCwsSnqKucnaB1d3u/wMK0tLfAwcNFR0zJysurrK86PEK4ubuPkJPn5+hERkv4+Pg+P0WJio6Zmp2y",
        "ViPZ2dtaOy2ztLaXmJtCREkxLjK5urzExcdaW2Dh4eJKNi8+MjDDw8XkZR14eX2NjpGhoaR7fIHNzs++v8HsaBxgPSzb29yOj5O9",
        "vb/a2tvX19jX2Nk+QEbp6erZYh65ubuDhIdNT1RdX2OSk5bS0tMwMjixsrTh4uOys7XPXx/gZB44Oj99foJ2d3tXWV6DhYgrLDKP",
        "TCeVTSdvcHTAWyKio6ZeYGTOz9BZW1+1trhTVVprbHCBRyk2MDJQUldUOi2foKNuQStSOS7z8/PQ0NLNzc9wQirt7e7EXCGbTyYy",
        "LzGARymsra9BNDDIyMpyc3fhZh62VyKhUSVWOS3aYh+mUiXk5OXS09SUlZiIiYygoaPd3t8/MzDc3N2DSCnpZx3taRxwcXV3eHxH",
        "Ni/MXiGnUySOSyedUCaTTSZ+RinqaRyLSidnPyyqUySHSiiiUiWBgoaAgYWZTybCXCFqa29yQypjPyy0hjDiAAAACXBIWXMAAB3m",
        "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",
        "6QAAAABJRU5ErkJggg==",
    ].join(""),
    "base64",
);
