type PropsDadosEstruturados = {
    /** Blocos schema.org; vão juntos num `@graph`. */
    blocos: object[];
};

/** JSON-LD da página. O `<` escapado impede que um texto feche a tag `script`. */
export default function DadosEstruturados({ blocos }: PropsDadosEstruturados) {
    const dados = { "@context": "https://schema.org", "@graph": blocos };

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }}
        />
    );
}
