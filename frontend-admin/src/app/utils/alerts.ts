import { isAxiosError } from "axios";
import Swal from "sweetalert2";

const MENSAGEM_PADRAO = "Não foi possível concluir. Tente novamente.";

/** Primeira mensagem do envelope `{ errors: [...] }` da API, ou a mensagem genérica. */
export const extrairMensagemErro = (erro: unknown): string => {
    if (isAxiosError<{ errors?: string[] }>(erro)) {
        return erro.response?.data?.errors?.[0] ?? MENSAGEM_PADRAO;
    }

    return MENSAGEM_PADRAO;
};

export const alertaErroApi = (erro: unknown) => {
    void Swal.fire({ title: "Não deu certo", text: extrairMensagemErro(erro), confirmButtonText: "Entendi" });
};

export const alertaSucesso = (mensagem: string) => {
    void Swal.fire({ title: mensagem, confirmButtonText: "Fechar" });
};

type OpcoesConfirmacao = {
    titulo: string;
    mensagem: string;
    textoConfirmar: string;
    /** Destaca o botão de confirmar em vermelho e deixa o foco em "Cancelar". */
    destrutiva?: boolean;
};

export const confirmar = async ({ titulo, mensagem, textoConfirmar, destrutiva = false }: OpcoesConfirmacao) => {
    const resultado = await Swal.fire({
        title: titulo,
        text: mensagem,
        icon: destrutiva ? "warning" : undefined,
        showCancelButton: true,
        reverseButtons: true,
        focusCancel: destrutiva,
        cancelButtonText: "Cancelar",
        confirmButtonText: textoConfirmar,
    });

    return resultado.isConfirmed;
};
