const PREFIXO = "fechadin";
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

type RascunhoGuardado = { salvo_em: number; valores: unknown };

const PREFIXO_RASCUNHO = `${PREFIXO}:rascunho`;
const PREFIXO_CORRECAO = `${PREFIXO}:sem-correcao`;

const montarChave = (usuarioId: string, nome: string) => `${PREFIXO_RASCUNHO}:${usuarioId}:${nome}`;

const montarChaveCorrecao = (usuarioId: string, campo: string) => `${PREFIXO_CORRECAO}:${usuarioId}:${campo}`;

/** Sem armazenamento disponível (janela privada, cota cheia) a tela segue sem rascunho. */
const gravar = (chave: string, valor: string) => {
    try {
        localStorage.setItem(chave, valor);
    } catch {
        // Nada a fazer: o rascunho é só uma conveniência.
    }
};

const lerItem = (chave: string): string | null => {
    try {
        return localStorage.getItem(chave);
    } catch {
        return null;
    }
};

export const salvar = (usuarioId: string, nome: string, valores: unknown) => {
    gravar(montarChave(usuarioId, nome), JSON.stringify({ salvo_em: Date.now(), valores }));
};

/** Valores guardados neste navegador para o usuário; `undefined` sem rascunho ou depois da validade. */
export const ler = <Valores>(usuarioId: string, nome: string): Valores | undefined => {
    try {
        const guardado = JSON.parse(lerItem(montarChave(usuarioId, nome)) ?? "null") as RascunhoGuardado | null;

        return guardado && Date.now() - guardado.salvo_em < VALIDADE_MS ? (guardado.valores as Valores) : undefined;
    } catch {
        return undefined;
    }
};

export const limpar = (usuarioId: string, nome: string) => {
    try {
        localStorage.removeItem(montarChave(usuarioId, nome));
    } catch {
        // Sem armazenamento não há rascunho para apagar.
    }
};

/** Apaga tudo o que este navegador guardou do usuário. */
export const limparUsuario = (usuarioId: string) => {
    const prefixos = [PREFIXO_RASCUNHO, PREFIXO_CORRECAO].map((prefixo) => `${prefixo}:${usuarioId}:`);

    try {
        Object.keys(localStorage)
            .filter((chave) => prefixos.some((prefixo) => chave.startsWith(prefixo)))
            .forEach((chave) => localStorage.removeItem(chave));
    } catch {
        // Sem armazenamento não há nada para apagar.
    }
};

/** Registra que o usuário desfez a correção do campo, para ela não voltar a atuar nele. */
export const desligarCorrecao = (usuarioId: string, campo: string) => {
    gravar(montarChaveCorrecao(usuarioId, campo), "1");
};

export const correcaoDesligada = (usuarioId: string, campo: string): boolean => {
    return lerItem(montarChaveCorrecao(usuarioId, campo)) !== null;
};
