import styles from "./Inicio.module.css";

const FORMATOS = [
    { nome: "Texto", exemplo: '"Instalar 3 câmeras, 150 cada, pro seu Jorge"' },
    { nome: "Áudio", exemplo: "Grave no caminho, do jeito que você fala" },
    { nome: "Foto", exemplo: "A anotação do caderno ou o local do serviço" },
    { nome: "PDF", exemplo: "A lista de materiais ou o projeto do cliente" },
    { nome: "Link", exemplo: "A página do produto que entra no orçamento" },
];

export default function Formatos() {
    return (
        <section className={styles.secao}>
            <div className={styles.cabecalhoSecao}>
                <h2>Do jeito que o pedido chegar</h2>
                <p>Não precisa ser áudio. Mande o que você tem, e pode misturar tudo no mesmo orçamento.</p>
            </div>

            <dl className={styles.formatos}>
                {FORMATOS.map(({ nome, exemplo }) => (
                    <div key={nome}>
                        <dt>{nome}</dt>
                        <dd>{exemplo}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
