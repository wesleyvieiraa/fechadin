"use client";

import { useEffect } from "react";

import { guardarOrigem } from "../../utils/origem";

export default function GuardarOrigem() {
    useEffect(guardarOrigem, []);

    return null;
}
