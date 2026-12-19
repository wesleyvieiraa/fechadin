/** Texto que se recalcula na tela; cada troca entra com uma animação curta. */
export default function ValorVivo({ valor }: { valor: string }) {
    return (
        <span key={valor} className="ds-troca">
            {valor}
        </span>
    );
}
