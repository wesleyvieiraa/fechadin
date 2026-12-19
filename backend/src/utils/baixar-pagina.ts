import { lookup } from "node:dns";
import { request as requisitarHttp } from "node:http";
import { request as requisitarHttps } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const TEMPO_LIMITE_MS = 10_000;
const LIMITE_BYTES = 20 * 1024 * 1024;
const MAXIMO_REDIRECIONAMENTOS = 3;
const PORTAS_PERMITIDAS = ["", "80", "443"];

const redesBloqueadas = new BlockList();

for (const [rede, prefixo] of [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
] as const) {
    redesBloqueadas.addSubnet(rede, prefixo, "ipv4");
}

const redePublicaIpv6 = new BlockList();

redePublicaIpv6.addSubnet("2000::", 3, "ipv6");

/** Faixas dentro de 2000::/3 que levam a outro endereço (túneis) ou são só de documentação. */
for (const [rede, prefixo] of [
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
] as const) {
    redesBloqueadas.addSubnet(rede, prefixo, "ipv6");
}

/** Diz se o endereço é da internet pública; rede interna, metadados da nuvem e túneis não são. */
export const ehIpPublico = (ip: string): boolean => {
    if (isIP(ip) === 4) {
        return !redesBloqueadas.check(ip, "ipv4");
    }

    return isIP(ip) === 6 && redePublicaIpv6.check(ip, "ipv6") && !redesBloqueadas.check(ip, "ipv6");
};

/** O endereço conferido é o mesmo usado na conexão, então o DNS não pode mudar entre uma coisa e outra. */
const resolverPublico: LookupFunction = (host, opcoes, retornar) => {
    lookup(host, { ...opcoes, all: true }, (erro, enderecos) => {
        const publicos = (enderecos ?? []).filter(({ address }) => ehIpPublico(address));

        if (erro || publicos.length === 0 || publicos.length !== enderecos.length) {
            return retornar(erro ?? new Error("Endereço não permitido."), []);
        }

        if (opcoes.all) {
            return retornar(null, publicos);
        }

        return retornar(null, publicos[0]!.address, publicos[0]!.family);
    });
};

export type PaginaBaixada = {
    conteudo: Buffer;
    /** Sem os parâmetros: "text/html". */
    mime: string;
    /** Endereço final, depois dos redirecionamentos. */
    url: string;
};

const conferirUrl = (endereco: URL) => {
    const host = endereco.hostname.replace(/^\[|\]$/g, "");

    if (
        !["http:", "https:"].includes(endereco.protocol) ||
        !PORTAS_PERMITIDAS.includes(endereco.port) ||
        (isIP(host) !== 0 && !ehIpPublico(host))
    ) {
        throw new Error("Endereço não permitido.");
    }
};

type Resposta = { redirecionamento: string } | { pagina: PaginaBaixada };

const requisitar = (endereco: URL, sinal: AbortSignal): Promise<Resposta> => {
    const abrir = endereco.protocol === "https:" ? requisitarHttps : requisitarHttp;

    return new Promise((resolver, rejeitar) => {
        const requisicao = abrir(
            endereco,
            {
                lookup: resolverPublico,
                signal: sinal,
                headers: {
                    "user-agent": "Mozilla/5.0 (compatible; OrcamentoBot/1.0)",
                    accept: "text/html,application/pdf,image/*;q=0.9",
                    "accept-language": "pt-BR,pt;q=0.9",
                    "accept-encoding": "identity",
                },
            },
            (resposta) => {
                const status = resposta.statusCode ?? 0;

                if (status >= 300 && status < 400 && resposta.headers.location) {
                    resposta.destroy();

                    return resolver({ redirecionamento: resposta.headers.location });
                }

                if (status !== 200) {
                    resposta.destroy();

                    return rejeitar(new Error(`Página respondeu ${status}.`));
                }

                const partes: Buffer[] = [];
                let tamanho = 0;

                resposta.on("data", (parte: Buffer) => {
                    tamanho += parte.length;
                    partes.push(parte);

                    if (tamanho > LIMITE_BYTES) {
                        resposta.destroy(new Error("Página grande demais."));
                    }
                });
                resposta.on("error", rejeitar);
                resposta.on("end", () =>
                    resolver({
                        pagina: {
                            conteudo: Buffer.concat(partes),
                            mime: (resposta.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase(),
                            url: endereco.href,
                        },
                    }),
                );
            },
        );

        requisicao.on("error", rejeitar);
        requisicao.end();
    });
};

/** Baixa um endereço da internet pública: até 3 redirecionamentos, 10 s no total e 20 MB. Lança erro fora disso. */
export const baixarPagina = async (url: string): Promise<PaginaBaixada> => {
    const sinal = AbortSignal.timeout(TEMPO_LIMITE_MS);
    let endereco = new URL(url);

    for (let i = 0; i <= MAXIMO_REDIRECIONAMENTOS; i++) {
        conferirUrl(endereco);

        const resposta = await requisitar(endereco, sinal);

        if ("pagina" in resposta) {
            return resposta.pagina;
        }

        endereco = new URL(resposta.redirecionamento, endereco);
    }

    throw new Error("Redirecionamentos demais.");
};
