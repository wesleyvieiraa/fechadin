import type { Metadata } from "next";

import DocumentoEmRevisao from "../_componentes/DocumentoEmRevisao";

export const metadata: Metadata = {
    title: "Acordo de tratamento de dados - FechaDin",
    alternates: { canonical: "/dpa/" },
    robots: { index: false },
};

export default function DpaPage() {
    return <DocumentoEmRevisao titulo="Acordo de tratamento de dados" />;
}
