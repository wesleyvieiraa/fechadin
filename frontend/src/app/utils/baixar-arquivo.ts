/** Entrega o conteúdo ao navegador como um download. */
export const baixarArquivo = (conteudo: Blob, nome: string) => {
    const url = URL.createObjectURL(conteudo);
    const link = document.createElement("a");

    link.href = url;
    link.download = nome;
    link.click();

    // O navegador ainda lê o endereço depois do clique.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
