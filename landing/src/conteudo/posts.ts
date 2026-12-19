export type BlocoPost =
    | { tipo: "paragrafo"; texto: string }
    | { tipo: "subtitulo"; texto: string }
    | { tipo: "lista"; itens: string[] }
    | { tipo: "passos"; itens: string[] };

export type Post = {
    /** Último segmento da URL, sem barras. */
    endereco: string;
    titulo: string;
    descricao: string;
    /** Data de publicação no formato ISO (AAAA-MM-DD). */
    publicado_em: string;
    atualizado_em: string;
    minutos_leitura: number;
    resumo: string;
    blocos: BlocoPost[];
};

export const POSTS: Post[] = [
    {
        endereco: "como-fazer-orcamento-de-servico",
        titulo: "Como fazer um orçamento de serviço que o cliente aprova",
        descricao:
            "Passo a passo para montar um orçamento de serviço claro, com preço que fecha e prazo de resposta curto. Com exemplo e checklist.",
        publicado_em: "2026-12-18",
        atualizado_em: "2026-12-18",
        minutos_leitura: 6,
        resumo: "Responder rápido, separar os itens e deixar o próximo passo claro: o que muda a taxa de aprovação.",
        blocos: [
            {
                tipo: "paragrafo",
                texto: "Quem pede orçamento quase nunca pede para uma pessoa só. O cliente manda a mesma mensagem para três ou quatro prestadores e, na maioria das vezes, fecha com quem responde primeiro com um orçamento que ele entende. Preço importa, mas clareza e velocidade pesam tanto quanto.",
            },
            {
                tipo: "paragrafo",
                texto: "Este guia mostra como montar um orçamento de serviço que o cliente lê em um minuto e aprova sem voltar com dez perguntas.",
            },
            { tipo: "subtitulo", texto: "1. Responda no mesmo dia, de preferência na mesma hora" },
            {
                tipo: "paragrafo",
                texto: "O orçamento que chega no dia seguinte disputa com outros que já chegaram. Se você precisa visitar o local, combine a visita na hora e mande o orçamento logo depois dela, ainda com tudo fresco na cabeça. Deixar para a noite é o caminho mais comum para o orçamento ficar parado.",
            },
            { tipo: "subtitulo", texto: "2. Separe cada item, com quantidade e valor" },
            {
                tipo: "paragrafo",
                texto: '"Serviço elétrico: R$ 2.300" assusta. "12 tomadas a R$ 35, 4 luminárias a R$ 60, troca do quadro R$ 480 e material R$ 650" explica. Quando o cliente vê de onde sai o total, ele discute item por item em vez de pedir desconto no todo.',
            },
            {
                tipo: "lista",
                itens: [
                    "Descrição curta do que será feito",
                    "Quantidade e unidade: m², metro linear, unidade, diária, hora",
                    "Valor unitário e total da linha",
                    "Material separado da mão de obra, quando fizer sentido",
                ],
            },
            { tipo: "subtitulo", texto: "3. Diga o que está e o que não está incluso" },
            {
                tipo: "paragrafo",
                texto: "Boa parte das brigas no fim do serviço nasce de uma frase que faltou no orçamento. Quebra de piso, pintura depois do conserto, retirada de entulho, material comprado pelo cliente: deixe escrito em observações. Isso protege você e passa confiança.",
            },
            { tipo: "subtitulo", texto: "4. Coloque prazo, validade e forma de pagamento" },
            {
                tipo: "paragrafo",
                texto: "O cliente quer saber quando começa, quanto tempo leva e como paga. A validade do orçamento (15 ou 30 dias é o comum) evita que você seja cobrado por um preço antigo depois que o material subiu. A forma de pagamento (entrada e saldo, Pix, cartão) já adianta a conversa de fechamento.",
            },
            { tipo: "subtitulo", texto: "5. Mande em PDF ou link, com a sua marca" },
            {
                tipo: "paragrafo",
                texto: "Orçamento digitado no meio da conversa se perde entre áudios e figurinhas. Um PDF com o seu logo, o número do orçamento e o total em destaque mostra que você é organizado, e o cliente consegue encaminhar para quem divide a decisão com ele.",
            },
            { tipo: "subtitulo", texto: "6. Facilite o sim" },
            {
                tipo: "paragrafo",
                texto: 'Termine com o próximo passo claro: "aprovando hoje, começo na segunda". Se o cliente puder aprovar com um toque, melhor ainda: o aceite fica registrado e você não depende de um "pode fazer" perdido no WhatsApp.',
            },
            { tipo: "subtitulo", texto: "7. Acompanhe quem não respondeu" },
            {
                tipo: "paragrafo",
                texto: 'Silêncio não é não. Dois ou três dias depois, uma mensagem curta ("conseguiu ver o orçamento?") recupera muito negócio. Saber se o cliente abriu o orçamento ajuda a escolher a hora certa de chamar.',
            },
            { tipo: "subtitulo", texto: "Checklist rápido" },
            {
                tipo: "passos",
                itens: [
                    "Respondi no mesmo dia?",
                    "Cada item tem quantidade, unidade e valor?",
                    "O total bate com a soma dos itens?",
                    "Está escrito o que não está incluso?",
                    "Tem prazo, validade e forma de pagamento?",
                    "O cliente sabe qual é o próximo passo?",
                ],
            },
            {
                tipo: "paragrafo",
                texto: "Se montar tudo isso no celular toma tempo, use o gerador de orçamento grátis do FechaDin, ou crie uma conta e mande o pedido por áudio no WhatsApp: o orçamento volta pronto em PDF, com o total calculado.",
            },
        ],
    },
    {
        endereco: "como-calcular-preco-de-servico",
        titulo: "Como calcular o preço do seu serviço sem trabalhar de graça",
        descricao:
            "Aprenda a calcular o preço de um serviço somando custos, horas e margem. Fórmula simples, exemplo com números e os erros que mais tiram dinheiro do prestador.",
        publicado_em: "2026-12-18",
        atualizado_em: "2026-12-18",
        minutos_leitura: 7,
        resumo: "Custo fixo, custo do serviço, sua hora e margem: a conta que separa o preço certo do preço no olho.",
        blocos: [
            {
                tipo: "paragrafo",
                texto: 'Muito prestador define preço olhando o vizinho: "o fulano cobra 30 o metro, vou cobrar 28". O problema é que o custo do fulano não é o seu. Quem cobra no olho costuma descobrir no fim do mês que trabalhou muito e sobrou pouco.',
            },
            {
                tipo: "paragrafo",
                texto: "A conta abaixo não precisa de planilha complicada. Dá para fazer uma vez, revisar a cada seis meses e usar como base em todo orçamento.",
            },
            { tipo: "subtitulo", texto: "1. Some os seus custos fixos do mês" },
            {
                tipo: "paragrafo",
                texto: "Tudo o que você paga trabalhando ou não: MEI ou contador, celular e internet, parcela e manutenção do carro, seguro, ferramentas que desgastam, aplicativos. Some e divida pelas horas que você realmente trabalha no mês (descontando deslocamento, orçamento e compras).",
            },
            {
                tipo: "lista",
                itens: [
                    "Exemplo: R$ 1.800 de custo fixo por mês",
                    "120 horas cobráveis no mês (cerca de 6 horas por dia útil)",
                    "Custo fixo por hora: R$ 1.800 ÷ 120 = R$ 15",
                ],
            },
            { tipo: "subtitulo", texto: "2. Defina quanto vale a sua hora" },
            {
                tipo: "paragrafo",
                texto: "Pense em quanto você quer tirar por mês para você, já contando férias e décimo terceiro que ninguém vai pagar. Divida pelas mesmas horas cobráveis.",
            },
            {
                tipo: "lista",
                itens: [
                    "Exemplo: R$ 5.400 por mês para você",
                    "R$ 5.400 ÷ 120 horas = R$ 45 por hora",
                    "Hora completa: R$ 45 + R$ 15 de custo fixo = R$ 60",
                ],
            },
            { tipo: "subtitulo", texto: "3. Estime as horas e o material de cada serviço" },
            {
                tipo: "paragrafo",
                texto: "Para cada serviço, conte as horas de execução, de deslocamento e de compra de material. Some o material com o preço que você paga, mais o frete e a ida à loja.",
            },
            { tipo: "subtitulo", texto: "4. Aplique a margem" },
            {
                tipo: "paragrafo",
                texto: "A margem cobre imprevisto, retrabalho e o crescimento do negócio. Entre 15% e 30% é o comum para serviço. Sem margem, qualquer problema sai do seu bolso.",
            },
            { tipo: "subtitulo", texto: "A fórmula" },
            {
                tipo: "paragrafo",
                texto: "Preço = (horas do serviço x hora completa + material) x (1 + margem).",
            },
            {
                tipo: "paragrafo",
                texto: "Exemplo: uma instalação que leva 5 horas, com R$ 220 de material e margem de 20%: (5 x R$ 60 + R$ 220) x 1,2 = R$ 624. Se o mercado paga R$ 450 por esse serviço, a conta mostra que algo precisa mudar: tempo, custo ou o tipo de cliente que você atende.",
            },
            { tipo: "subtitulo", texto: "Preço por metro, por ponto ou por diária" },
            {
                tipo: "paragrafo",
                texto: "Pintor cobra por metro quadrado, eletricista por ponto, marceneiro por metro linear. A lógica é a mesma: descubra quantos metros ou pontos você faz por hora e divida a hora completa por eles. Se você pinta 12 m² por hora e a sua hora completa é R$ 60, o metro de mão de obra sai a R$ 5, mais material e margem.",
            },
            { tipo: "subtitulo", texto: "Erros que mais tiram dinheiro" },
            {
                tipo: "lista",
                itens: [
                    "Não cobrar o tempo de orçamento, visita e compra de material",
                    "Esquecer o desgaste das ferramentas e do carro",
                    "Dar desconto no total em vez de tirar um item",
                    "Não ter validade no orçamento e segurar preço antigo",
                    'Arredondar para baixo para "não perder o cliente"',
                ],
            },
            {
                tipo: "paragrafo",
                texto: "Com o preço definido, o próximo passo é mandar o orçamento rápido. No FechaDin, você fala os itens e os valores por áudio e o sistema calcula os totais, sem erro de conta.",
            },
        ],
    },
    {
        endereco: "o-que-um-orcamento-precisa-ter",
        titulo: "O que um orçamento precisa ter: 10 itens para passar confiança",
        descricao:
            "Os 10 itens que todo orçamento de serviço deve ter, do número ao aceite do cliente, para evitar mal-entendido e fechar mais.",
        publicado_em: "2026-12-18",
        atualizado_em: "2026-12-18",
        minutos_leitura: 5,
        resumo: "Do número do orçamento ao aceite: o que não pode faltar para o cliente confiar e aprovar.",
        blocos: [
            {
                tipo: "paragrafo",
                texto: 'Um orçamento é a primeira coisa "oficial" que o cliente recebe de você. Ele mostra organização antes mesmo do serviço começar. E, se der problema depois, é o documento que diz o que foi combinado.',
            },
            { tipo: "paragrafo", texto: "Estes são os itens que não podem faltar:" },
            {
                tipo: "passos",
                itens: [
                    "Seus dados: nome ou razão social, telefone, e-mail e CPF ou CNPJ. Com logo, melhor.",
                    'Número do orçamento: ajuda a achar depois e mostra que você tem controle ("Nº 0123").',
                    "Data de emissão e validade: 15 ou 30 dias protege você da alta do material.",
                    "Dados do cliente: nome, telefone e o endereço do serviço.",
                    "Itens separados: descrição, quantidade, unidade e valor de cada um.",
                    "Total em destaque, com desconto quando houver, e a soma batendo com os itens.",
                    "O que não está incluso: quebra, pintura, entulho, material do cliente.",
                    "Prazo: quando começa e quanto tempo leva.",
                    "Forma de pagamento: entrada, saldo, Pix, cartão, parcelamento.",
                    "Como aprovar: assinatura, resposta por escrito ou aprovação pelo link.",
                ],
            },
            { tipo: "subtitulo", texto: "Garantia e normas" },
            {
                tipo: "paragrafo",
                texto: "Em serviços técnicos, vale citar a garantia (o Código de Defesa do Consumidor dá 90 dias para o cliente reclamar de defeito em serviço durável) e a norma seguida, como a NBR 5410 na elétrica. Isso responde a uma pergunta que o cliente nem sempre faz, mas tem.",
            },
            { tipo: "subtitulo", texto: "Formato: PDF ganha da mensagem solta" },
            {
                tipo: "paragrafo",
                texto: "Orçamento em texto no WhatsApp some no meio da conversa. Em PDF, ele pode ser salvo, impresso e encaminhado para o sócio ou para o síndico. Um link de aprovação vai além: o cliente aprova com um toque e você sabe quando ele abriu.",
            },
            { tipo: "subtitulo", texto: "Modelo pronto" },
            {
                tipo: "paragrafo",
                texto: "Na página de modelos do FechaDin há um modelo em branco com todos esses campos, e modelos preenchidos por ramo. Se preferir montar no celular, o gerador de orçamento grátis cria o PDF na hora, sem cadastro.",
            },
        ],
    },
];

export const buscarPost = (endereco: string) => POSTS.find((post) => post.endereco === endereco);

export const montarCaminhoPost = (post: Post) => `/blog/${post.endereco}/`;
