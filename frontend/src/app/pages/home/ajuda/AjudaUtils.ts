import {
    MAXIMO_ANEXOS_ATENDIMENTO,
    TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES,
    TipoAtendimento,
    TIPOS_ANEXO_ATENDIMENTO,
} from "@fechadin/shared";
import { Bug, Lightbulb, LifeBuoy, type LucideIcon } from "lucide-react";

export const ATENDIMENTOS_POR_PAGINA = 10;

export const TIPOS: Record<
    TipoAtendimento,
    { rotulo: string; descricao: string; Icone: LucideIcon; exemploAssunto: string; exemploMensagem: string }
> = {
    [TipoAtendimento.SUPORTE]: {
        rotulo: "Falar com o suporte",
        descricao: "Dúvida, plano ou cobrança",
        Icone: LifeBuoy,
        exemploAssunto: "Ex.: Como troco o meu plano?",
        exemploMensagem: "Conte o que você precisa.",
    },
    [TipoAtendimento.PROBLEMA]: {
        rotulo: "Reportar um problema",
        descricao: "Algo não funcionou",
        Icone: Bug,
        exemploAssunto: "Ex.: O PDF não abre",
        exemploMensagem: "O que você fez, o que esperava e o que aconteceu.",
    },
    [TipoAtendimento.SUGESTAO]: {
        rotulo: "Dar uma sugestão",
        descricao: "Uma ideia para melhorar",
        Icone: Lightbulb,
        exemploAssunto: "Ex.: Repetir um orçamento antigo",
        exemploMensagem: "Como ajudaria no seu dia a dia?",
    },
};

const FORMATADOR_ENVIO = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

export const formatarEnvio = (data: string) => FORMATADOR_ENVIO.format(new Date(data));

/** Motivo para não aceitar os arquivos escolhidos; `null` quando todos podem entrar. */
export const validarAnexos = (arquivos: Pick<File, "type" | "size">[], totalAtual: number): string | null => {
    if (totalAtual + arquivos.length > MAXIMO_ANEXOS_ATENDIMENTO) {
        return `Envie até ${MAXIMO_ANEXOS_ATENDIMENTO} imagens.`;
    }

    if (arquivos.some(({ type }) => !TIPOS_ANEXO_ATENDIMENTO.some((tipo) => tipo === type))) {
        return "Envie imagens em PNG, JPG ou WebP.";
    }

    return arquivos.some(({ size }) => size > TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES)
        ? "Cada imagem pode ter até 5 MB. Envie uma menor."
        : null;
};

/** Conteúdo do arquivo como data URL. */
export const lerArquivo = (arquivo: File) => {
    return new Promise<string>((resolver, rejeitar) => {
        const leitor = new FileReader();

        leitor.onload = () => resolver(leitor.result as string);
        leitor.onerror = () => rejeitar(new Error("Não foi possível ler a imagem."));
        leitor.readAsDataURL(arquivo);
    });
};
