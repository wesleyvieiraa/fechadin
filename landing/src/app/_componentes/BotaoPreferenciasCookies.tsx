"use client";

import { abrirPreferenciasCookies } from "../../utils/consentimento";

export default function BotaoPreferenciasCookies() {
    return (
        <button type="button" onClick={abrirPreferenciasCookies}>
            Preferências de cookies
        </button>
    );
}
