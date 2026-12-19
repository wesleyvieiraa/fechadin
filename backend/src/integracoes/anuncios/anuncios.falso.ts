import { PlataformaAnuncio } from "@fechadin/shared";

import type { CanalConversao, ConversaoAnuncio } from "./anuncios";

/** Conversões "enviadas" nos testes, por plataforma. */
export const conversoesEnviadas: (ConversaoAnuncio & { plataforma: PlataformaAnuncio })[] = [];

const criarCanalFalso = (plataforma: PlataformaAnuncio, exigeClique: boolean): CanalConversao => ({
    plataforma,
    configurado: () => true,
    aceita: (conversao) => !exigeClique || Boolean(conversao.gclid || conversao.gbraid || conversao.wbraid),
    enviar: async (conversao) => {
        conversoesEnviadas.push({ ...conversao, plataforma });
    },
});

export const canaisConversaoFalsos = [
    criarCanalFalso(PlataformaAnuncio.META, false),
    criarCanalFalso(PlataformaAnuncio.GOOGLE_ADS, true),
];
