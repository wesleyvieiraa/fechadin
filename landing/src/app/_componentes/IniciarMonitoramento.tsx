"use client";

import { useEffect } from "react";

import { iniciarMonitoramento } from "../../utils/monitoramento";

export default function IniciarMonitoramento() {
    useEffect(() => {
        void iniciarMonitoramento();
    }, []);

    return null;
}
