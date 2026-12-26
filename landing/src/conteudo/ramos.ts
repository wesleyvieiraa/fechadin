import { type DadosItemOrcamento, RamoAtividade } from "@fechadin/shared";

export type Duvida = { pergunta: string; resposta: string };

export type ConteudoRamo = {
    ramo: RamoAtividade;
    /** Último segmento da URL, sem barras: "orcamento-para-eletricista". */
    endereco: string;
    /** Como o ramo aparece em listas e no rodapé. */
    nome: string;
    titulo: string;
    descricao: string;
    chamada: string;
    abertura: string;
    /** Exemplo de mensagem mandada no WhatsApp. */
    pedido: string;
    cliente_exemplo: string;
    itens: DadosItemOrcamento[];
    pagamento: string;
    observacoes: string;
    /** O que não pode faltar no orçamento desse ramo. */
    checklist: string[];
    duvidas: Duvida[];
};

export const RAMOS: ConteudoRamo[] = [
    {
        ramo: RamoAtividade.OUTRO,
        endereco: "orcamento-para-festas-e-eventos",
        nome: "Festas e eventos",
        titulo: "Orçamento para festas e eventos pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de decoração, buffet, som e equipe em PDF com a sua marca, por pessoa ou por pacote, feito pelo WhatsApp. Seu cliente aprova pelo link.",
        chamada: "Orçamento de festa enviado enquanto a data ainda está livre",
        abertura:
            "Decoração, buffet por pessoa, som, equipe. Mande um áudio com o que o cliente pediu e responda com um orçamento organizado, item por item, com a sua marca.",
        pedido: "Orçamento pra Júlia, festa de 15 anos: decoração 1.800, buffet pra 80 pessoas a 45 e DJ por 900.",
        cliente_exemplo: "Júlia Ferreira",
        itens: [
            { descricao: "Decoração do salão", quantidade: 1, unidade: "un", valor_unitario_centavos: 180_000 },
            { descricao: "Buffet por pessoa", quantidade: 80, unidade: "un", valor_unitario_centavos: 4_500 },
            { descricao: "DJ com som e iluminação", quantidade: 1, unidade: "un", valor_unitario_centavos: 90_000 },
        ],
        pagamento: "30% para reservar a data e o restante até 7 dias antes da festa.",
        observacoes: "Montagem e desmontagem inclusas. Número final de convidados até 10 dias antes do evento.",
        checklist: [
            "Data, horário, local e número de convidados",
            "O que é cobrado por pessoa e o que é valor fechado",
            "Montagem, desmontagem, transporte e horas de equipe",
            "Sinal para reservar a data e regra de cancelamento",
        ],
        duvidas: [
            {
                pergunta: "Dá para cobrar por pessoa?",
                resposta: 'Dá. Fale "buffet pra 80 pessoas a 45" e o total sai calculado.',
            },
            {
                pergunta: "E se o número de convidados mudar?",
                resposta:
                    "Responda no WhatsApp com o número novo. Sai outra versão do orçamento, e o link do cliente mostra a mais recente.",
            },
            {
                pergunta: "Posso mandar foto de referência da decoração?",
                resposta: "Pode. Mande a foto junto com o pedido, e ela entra no orçamento.",
            },
        ],
    },
    {
        ramo: RamoAtividade.ELETRICA,
        endereco: "orcamento-para-eletricista",
        nome: "Eletricista",
        titulo: "Orçamento para eletricista pelo WhatsApp - FechaDin",
        descricao:
            "Mande o áudio do serviço elétrico no WhatsApp e receba o orçamento em PDF com a sua marca. Tomadas, quadro, fiação e mão de obra, com o total certo.",
        chamada: "Orçamento de elétrica pronto antes de sair da obra",
        abertura:
            "Você mediu o quadro, contou os pontos e já sabe o preço. Grave um áudio no WhatsApp do jeito que falaria com o cliente e receba o orçamento em PDF, item por item, com a sua marca.",
        pedido: "Orçamento pro Carlos: trocar 12 tomadas a 35, instalar 4 luminárias a 60 e trocar o quadro, 480 de mão de obra mais 650 de material.",
        cliente_exemplo: "Carlos Mendes",
        itens: [
            { descricao: "Troca de tomada", quantidade: 12, unidade: "un", valor_unitario_centavos: 3_500 },
            { descricao: "Instalação de luminária", quantidade: 4, unidade: "un", valor_unitario_centavos: 6_000 },
            {
                descricao: "Troca do quadro de distribuição (mão de obra)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 48_000,
            },
            {
                descricao: "Material do quadro (disjuntores, DR e barramento)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 65_000,
            },
        ],
        pagamento: "50% na aprovação e 50% na entrega. Pix ou cartão.",
        observacoes: "Serviço conforme NBR 5410. Garantia de 90 dias na mão de obra.",
        checklist: [
            "Cada ponto separado: tomada, interruptor, luminária, chuveiro",
            "Material e mão de obra em linhas diferentes, para o cliente entender o preço",
            "Normas seguidas (NBR 5410) e se a obra precisa de ART",
            "Prazo de execução e garantia do serviço",
        ],
        duvidas: [
            {
                pergunta: "Dá para colocar o material e a mão de obra separados?",
                resposta:
                    'Sim. Fale como preferir: "material 650, mão de obra 480". O FechaDin monta uma linha para cada coisa e soma o total no fim.',
            },
            {
                pergunta: "Posso mandar a foto da lista de material da loja?",
                resposta:
                    "Pode. Mande a foto ou o PDF do orçamento do fornecedor e diga quanto cobra de mão de obra. Os itens entram no seu orçamento.",
            },
            {
                pergunta: "Meu cliente consegue aprovar pelo celular?",
                resposta:
                    "Consegue. Ele recebe o link, confere os itens e aprova ali mesmo. Você recebe o aviso no WhatsApp.",
            },
        ],
    },
    {
        ramo: RamoAtividade.OUTRO,
        endereco: "orcamento-para-assistencia-tecnica",
        nome: "Assistência técnica",
        titulo: "Orçamento para assistência técnica pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de conserto de celular, notebook e eletrodoméstico em PDF com a sua marca: peça, mão de obra e garantia, feito pelo WhatsApp.",
        chamada: "Orçamento do conserto pronto com o aparelho ainda na bancada",
        abertura:
            "Você achou o defeito e já sabe a peça. Mande um áudio com o que precisa ser feito, envie o orçamento e comece o conserto quando o cliente aprovar pelo link.",
        pedido: "Orçamento pro Paulo, notebook que não liga a tela: tela nova 620, limpeza interna 120 e mão de obra 150.",
        cliente_exemplo: "Paulo Nogueira",
        itens: [
            { descricao: "Tela nova para notebook", quantidade: 1, unidade: "un", valor_unitario_centavos: 62_000 },
            { descricao: "Limpeza interna", quantidade: 1, unidade: "un", valor_unitario_centavos: 12_000 },
            { descricao: "Mão de obra da troca", quantidade: 1, unidade: "un", valor_unitario_centavos: 15_000 },
        ],
        pagamento: "Pix ou cartão na retirada do aparelho.",
        observacoes: "Prazo de 3 dias úteis após a aprovação. Garantia de 90 dias na peça e na mão de obra.",
        checklist: [
            "Aparelho, marca, modelo e defeito encontrado",
            "Peça e mão de obra em linhas diferentes",
            "Se a peça é original, compatível ou recondicionada",
            "Prazo do conserto e garantia",
        ],
        duvidas: [
            {
                pergunta: "Como provo que o cliente autorizou o conserto?",
                resposta:
                    "Ele aprova pelo link, e a aprovação fica registrada no orçamento. Você recebe o aviso e pode começar.",
            },
            {
                pergunta: "Achei outro defeito depois de abrir. E agora?",
                resposta:
                    "Diga no WhatsApp o que incluir. Sai uma versão nova, e o link do cliente mostra a mais recente.",
            },
            {
                pergunta: "Posso mandar foto do defeito?",
                resposta: "Pode. A foto entra no orçamento e ajuda o cliente a entender o conserto.",
            },
        ],
    },
    {
        ramo: RamoAtividade.MARCENARIA,
        endereco: "orcamento-para-marceneiro",
        nome: "Marceneiro",
        titulo: "Orçamento para marceneiro pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de móveis planejados em PDF com a sua marca, a partir de um áudio ou da foto do projeto. Medidas, MDF, ferragens e instalação no mesmo lugar.",
        chamada: "Orçamento de móvel planejado sem passar a noite no computador",
        abertura:
            "Medida na mão, projeto no celular, cliente esperando. Mande as medidas, a foto do croqui ou o PDF do projeto e receba o orçamento pronto, com acabamento, ferragens e instalação.",
        pedido: "Orçamento pra Juliana: armário de cozinha 3,2 metros lineares a 1.450 o metro, MDF branco TX, puxador perfil, 6 dobradiças com amortecedor a 38. Instalação 600.",
        cliente_exemplo: "Juliana Prado",
        itens: [
            {
                descricao: "Armário de cozinha em MDF branco TX",
                quantidade: 3.2,
                unidade: "m",
                valor_unitario_centavos: 145_000,
            },
            { descricao: "Dobradiça com amortecedor", quantidade: 6, unidade: "un", valor_unitario_centavos: 3_800 },
            { descricao: "Instalação", quantidade: 1, unidade: "un", valor_unitario_centavos: 60_000 },
        ],
        pagamento: "40% de entrada, 30% na entrega das peças e 30% na instalação.",
        observacoes: "Prazo de fabricação de 25 dias úteis após a aprovação do projeto. Garantia de 1 ano.",
        checklist: [
            "Medidas e metro linear de cada móvel",
            "Material e acabamento: MDF, espessura, cor e padrão",
            "Ferragens: dobradiças, corrediças, puxadores",
            "Prazo de fabricação, instalação e garantia",
        ],
        duvidas: [
            {
                pergunta: "Consigo mandar o projeto do Promob ou de outro programa?",
                resposta:
                    "Consegue. Mande o PDF ou a imagem do projeto e diga os valores. O FechaDin lê o arquivo e monta os itens.",
            },
            {
                pergunta: "Dá para cobrar por metro linear?",
                resposta:
                    'Dá. Diga a medida e o preço do metro, por exemplo "3,2 metros a 1.450", e o total da linha sai calculado.',
            },
            {
                pergunta: "As fotos dos móveis entram no orçamento?",
                resposta:
                    "Entram. Mande as fotos junto com o pedido e elas aparecem no item certo, no PDF e no link do cliente.",
            },
        ],
    },
    {
        ramo: RamoAtividade.OUTRO,
        endereco: "orcamento-para-estetica-automotiva",
        nome: "Estética automotiva",
        titulo: "Orçamento para estética automotiva pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de polimento, higienização e vitrificação em PDF com a sua marca, com cada serviço e o total certo, feito pelo WhatsApp.",
        chamada: "Orçamento do carro pronto antes de o cliente ir embora",
        abertura:
            "Você olhou a pintura, os bancos e os faróis. Mande um áudio com os serviços e os valores e entregue um orçamento com a cara da sua estética, não um preço solto na conversa.",
        pedido: "Orçamento pra Marta, Corolla prata: polimento técnico 450, higienização interna 300 e restauração dos 2 faróis a 80 cada.",
        cliente_exemplo: "Marta Ribeiro",
        itens: [
            { descricao: "Polimento técnico", quantidade: 1, unidade: "un", valor_unitario_centavos: 45_000 },
            { descricao: "Higienização interna", quantidade: 1, unidade: "un", valor_unitario_centavos: 30_000 },
            { descricao: "Restauração de farol", quantidade: 2, unidade: "un", valor_unitario_centavos: 8_000 },
        ],
        pagamento: "Pix ou cartão na entrega do carro.",
        observacoes: "Carro pronto em 2 dias. Riscos profundos podem não sair por completo no polimento.",
        checklist: [
            "Modelo, cor e estado do carro na chegada",
            "Cada serviço em uma linha: polimento, higienização, vitrificação",
            "O que o serviço resolve e o que não resolve",
            "Prazo de entrega e cuidados depois do serviço",
        ],
        duvidas: [
            {
                pergunta: "Posso mandar fotos do carro?",
                resposta: "Pode. As fotos entram no orçamento e mostram o estado do carro na chegada.",
            },
            {
                pergunta: "Dá para dar desconto no pacote?",
                resposta: "Dá. Diga o desconto em reais ou em porcentagem, e o total sai calculado.",
            },
            {
                pergunta: "Fico sabendo se o cliente aprovou?",
                resposta: "Fica. Você recebe o aviso no WhatsApp quando ele abre o link e quando aprova.",
            },
        ],
    },
    {
        ramo: RamoAtividade.HIDRAULICA,
        endereco: "orcamento-para-encanador",
        nome: "Encanador",
        titulo: "Orçamento para encanador pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de serviço hidráulico em PDF com a sua marca, feito por áudio no WhatsApp. Vazamento, troca de registro, caixa d'água e mão de obra com o total certo.",
        chamada: "Orçamento de hidráulica na hora, ainda na casa do cliente",
        abertura:
            "Achou o vazamento, sabe o que precisa trocar. Grave um áudio com os serviços e os valores e mande para o cliente um orçamento profissional antes de ir embora.",
        pedido: "Orçamento pro seu Antônio: caça vazamento 250, trocar 2 registros a 120 com material, limpeza da caixa d'água de mil litros 280.",
        cliente_exemplo: "Antônio Ferreira",
        itens: [
            { descricao: "Detecção de vazamento", quantidade: 1, unidade: "un", valor_unitario_centavos: 25_000 },
            {
                descricao: "Troca de registro (com material)",
                quantidade: 2,
                unidade: "un",
                valor_unitario_centavos: 12_000,
            },
            {
                descricao: "Limpeza de caixa d'água 1.000 L",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 28_000,
            },
        ],
        pagamento: "Pix na conclusão do serviço.",
        observacoes: "Quebra e recomposição de piso ou parede não inclusas. Garantia de 90 dias.",
        checklist: [
            "O serviço de diagnóstico separado do conserto",
            "Se o material está incluso ou não em cada item",
            "O que fica de fora: quebra de piso, azulejo, pintura",
            "Garantia e prazo para começar",
        ],
        duvidas: [
            {
                pergunta: "E se eu ainda não sei o tamanho do serviço?",
                resposta:
                    "Faça o orçamento da visita e do diagnóstico primeiro. Depois, mande o pedido do conserto e saia com um orçamento novo em segundos.",
            },
            {
                pergunta: "Dá para mudar um valor depois de pronto?",
                resposta:
                    'Dá. Responda no WhatsApp, por exemplo "muda o registro para 140", e sai uma versão nova só com essa mudança.',
            },
            {
                pergunta: "Funciona para serviço de emergência?",
                resposta: "Funciona. O orçamento fica pronto em menos de um minuto depois que você confirma o resumo.",
            },
        ],
    },
    {
        ramo: RamoAtividade.PINTURA,
        endereco: "orcamento-para-pintor",
        nome: "Pintor",
        titulo: "Orçamento para pintor pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de pintura por metro quadrado em PDF com a sua marca. Mande as medidas por áudio no WhatsApp e receba o total de mão de obra e material.",
        chamada: "Orçamento de pintura por metro quadrado, pronto pelo WhatsApp",
        abertura:
            "Você mede, multiplica, soma a tinta e ainda precisa montar o documento. Mande as medidas e o preço do metro e o FechaDin faz a conta e o PDF.",
        pedido: "Orçamento pra Ana Paula: pintura da sala e dois quartos, 85 metros a 28 reais. Massa corrida no teto da sala, 22 metros a 18. Material 640.",
        cliente_exemplo: "Ana Paula Souza",
        itens: [
            {
                descricao: "Pintura de paredes (sala e dois quartos)",
                quantidade: 85,
                unidade: "m²",
                valor_unitario_centavos: 2_800,
            },
            {
                descricao: "Massa corrida no teto da sala",
                quantidade: 22,
                unidade: "m²",
                valor_unitario_centavos: 1_800,
            },
            {
                descricao: "Material (tinta acrílica, massa e lixa)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 64_000,
            },
        ],
        pagamento: "30% de entrada e o restante na entrega.",
        observacoes: "Duas demãos de tinta acrílica fosca. Móveis afastados pelo cliente antes do início.",
        checklist: [
            "Área em metros quadrados de cada ambiente",
            "Preparação: lixa, massa, selador",
            "Tipo de tinta, cor e número de demãos",
            "Quem fornece o material e quem afasta os móveis",
        ],
        duvidas: [
            {
                pergunta: "O FechaDin calcula os metros quadrados?",
                resposta:
                    "Você informa a área de cada ambiente e o preço do metro. A multiplicação e o total são feitos pelo sistema, sem erro de conta.",
            },
            {
                pergunta: "Posso mandar foto da parede?",
                resposta: "Pode. A foto entra no orçamento e ajuda o cliente a lembrar do que foi combinado.",
            },
            {
                pergunta: "O cliente vê o orçamento com a minha marca?",
                resposta:
                    "Vê. O PDF e o link saem com o seu logo e as suas cores. O FechaDin aparece só num rodapé discreto.",
            },
        ],
    },
    {
        ramo: RamoAtividade.REFORMAS,
        endereco: "orcamento-de-reforma",
        nome: "Reformas em geral",
        titulo: "Orçamento de reforma pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de reforma e obra em PDF com a sua marca: demolição, alvenaria, piso, revestimento e mão de obra, montado a partir de áudios e fotos no WhatsApp.",
        chamada: "Orçamento de reforma completo, etapa por etapa",
        abertura:
            "Reforma tem muita linha: demolição, alvenaria, piso, acabamento. Mande tudo como sair, em áudio, foto ou texto, e receba o orçamento organizado e com o total certo.",
        pedido: "Orçamento pro Ricardo, reforma do banheiro: demolição 900, contrapiso 6 metros a 45, porcelanato 14 metros a 85 de mão de obra, louças e metais 1.800, entulho 350.",
        cliente_exemplo: "Ricardo Almeida",
        itens: [
            {
                descricao: "Demolição do revestimento e piso",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 90_000,
            },
            { descricao: "Contrapiso", quantidade: 6, unidade: "m²", valor_unitario_centavos: 4_500 },
            {
                descricao: "Assentamento de porcelanato (mão de obra)",
                quantidade: 14,
                unidade: "m²",
                valor_unitario_centavos: 8_500,
            },
            { descricao: "Louças e metais", quantidade: 1, unidade: "un", valor_unitario_centavos: 180_000 },
            {
                descricao: "Retirada de entulho (caçamba)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 35_000,
            },
        ],
        pagamento: "Pagamento por etapa concluída, conforme cronograma.",
        observacoes: "Prazo estimado de 15 dias úteis. Revestimento escolhido e comprado pelo cliente.",
        checklist: [
            "Etapas da obra na ordem em que acontecem",
            "Unidade de cada item: m², metro linear, unidade, diária",
            "O que o cliente compra e o que você fornece",
            "Cronograma e forma de pagamento por etapa",
        ],
        duvidas: [
            {
                pergunta: "Posso mandar vários áudios para o mesmo orçamento?",
                resposta:
                    "Pode. O FechaDin junta as mensagens que chegam em sequência e monta um orçamento só. Quando terminar, confira o resumo.",
            },
            {
                pergunta: "Dá para dar desconto no total?",
                resposta:
                    'Dá. Diga "desconto de 300" ou "10% de desconto" e o total é recalculado no código, sem erro de conta.',
            },
            {
                pergunta: "E se o cliente pedir para tirar um item?",
                resposta:
                    "Responda no WhatsApp o que mudar. Sai uma versão nova do orçamento e o link do cliente mostra a mais recente.",
            },
        ],
    },
    {
        ramo: RamoAtividade.SERRALHERIA,
        endereco: "orcamento-para-serralheiro",
        nome: "Serralheiro",
        titulo: "Orçamento para serralheiro pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de serralheria em PDF com a sua marca: portão, grade, estrutura metálica e instalação, montado a partir de áudio, medidas e fotos no WhatsApp.",
        chamada: "Orçamento de portão e grade sem refazer conta",
        abertura:
            "Medida do vão, perfil, pintura e motor. Mande tudo por áudio ou foto da anotação e receba o orçamento com cada parte separada e o total pronto.",
        pedido: "Orçamento pro Marcos: portão basculante 3 por 2,4, chapa galvanizada, 2.900. Motor 1.150 instalado. Grade da janela 1,2 por 1, 380. Pintura eletrostática inclusa.",
        cliente_exemplo: "Marcos Oliveira",
        itens: [
            {
                descricao: "Portão basculante 3,0 x 2,4 m em chapa galvanizada",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 290_000,
            },
            {
                descricao: "Motor para portão basculante (instalado)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 115_000,
            },
            { descricao: "Grade de janela 1,2 x 1,0 m", quantidade: 1, unidade: "un", valor_unitario_centavos: 38_000 },
        ],
        pagamento: "50% na aprovação e 50% na instalação.",
        observacoes: "Pintura eletrostática na cor preta inclusa. Prazo de 12 dias úteis.",
        checklist: [
            "Medidas de cada peça e tipo de material",
            "Pintura ou acabamento incluso",
            "Automação, fechadura e acessórios separados",
            "Prazo de fabricação e instalação",
        ],
        duvidas: [
            {
                pergunta: "Dá para incluir fotos de modelos de portão?",
                resposta: "Dá. Mande as fotos ou o link do modelo e elas entram no orçamento, no item certo.",
            },
            {
                pergunta: "Consigo cobrar por quilo ou por metro?",
                resposta: 'Consegue. Informe a unidade e o preço ("45 kg a 28") e o total da linha sai calculado.',
            },
            {
                pergunta: "O orçamento fica com a minha marca?",
                resposta: "Fica. Logo, cores e dados da sua empresa no PDF e no link de aprovação.",
            },
        ],
    },
    {
        ramo: RamoAtividade.VIDRACARIA,
        endereco: "orcamento-para-vidraceiro",
        nome: "Vidraceiro",
        titulo: "Orçamento para vidraceiro pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de vidraçaria em PDF com a sua marca: box, janela, espelho e fechamento de sacada por metro quadrado, feito pelo WhatsApp.",
        chamada: "Orçamento de box e espelho por metro quadrado, sem planilha",
        abertura:
            "Vidro é medida, espessura e ferragem. Mande as medidas e os valores por áudio e o FechaDin monta o orçamento com cada peça e o total calculado.",
        pedido: "Orçamento pra Fernanda: box de canto 1,2 por 1,9, vidro temperado 8 mm incolor, 1.350 com kit. Espelho do banheiro 0,9 por 1,2 a 420 o metro.",
        cliente_exemplo: "Fernanda Lima",
        itens: [
            {
                descricao: "Box de canto 1,2 x 1,9 m, temperado 8 mm incolor, com kit",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 135_000,
            },
            { descricao: "Espelho 4 mm lapidado", quantidade: 1.08, unidade: "m²", valor_unitario_centavos: 42_000 },
        ],
        pagamento: "Entrada de 50% e o restante na instalação.",
        observacoes: "Prazo de 10 dias úteis após a medição final. Garantia de 1 ano nas ferragens.",
        checklist: [
            "Medida, espessura e tipo de vidro de cada peça",
            "Cor do vidro e das ferragens",
            "Medição final antes da produção",
            "Prazo de entrega e garantia",
        ],
        duvidas: [
            {
                pergunta: "O FechaDin calcula a área do vidro?",
                resposta:
                    "Você informa a área ou a quantidade e o preço por metro quadrado. O total da linha e do orçamento sai calculado no sistema.",
            },
            {
                pergunta: "Posso mandar a tabela do fornecedor?",
                resposta: "Pode. Mande o PDF ou a foto e diga a sua margem ou o preço final de cada peça.",
            },
            {
                pergunta: "Meu cliente aprova sem baixar nada?",
                resposta: "Aprova. O link abre no navegador do celular e o aceite fica registrado com data e hora.",
            },
        ],
    },
    {
        ramo: RamoAtividade.GESSO,
        endereco: "orcamento-para-gesseiro",
        nome: "Gesso e drywall",
        titulo: "Orçamento para gesseiro e drywall pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de forro de gesso, drywall e sanca em PDF com a sua marca, por metro quadrado ou linear, feito a partir de áudio no WhatsApp.",
        chamada: "Orçamento de forro e drywall com a medida certa",
        abertura:
            "Forro em metro quadrado, sanca em metro linear, tabica, isolamento. Fale os números e receba o orçamento com cada serviço separado e o total pronto.",
        pedido: "Orçamento pro Paulo: forro de drywall na sala 32 metros a 95, sanca invertida 14 metros lineares a 110, parede de drywall 18 metros a 130.",
        cliente_exemplo: "Paulo Henrique",
        itens: [
            { descricao: "Forro de drywall", quantidade: 32, unidade: "m²", valor_unitario_centavos: 9_500 },
            { descricao: "Sanca invertida", quantidade: 14, unidade: "m", valor_unitario_centavos: 11_000 },
            {
                descricao: "Parede de drywall com isolamento",
                quantidade: 18,
                unidade: "m²",
                valor_unitario_centavos: 13_000,
            },
        ],
        pagamento: "40% de entrada, 60% na conclusão.",
        observacoes: "Material incluso. Pintura não inclusa. Prazo de 8 dias úteis.",
        checklist: [
            "Metragem de forro e parede e metros lineares de sanca",
            "Material incluso ou só mão de obra",
            "Acabamento: massa, fita, pintura",
            "Prazo e condição do local para a obra",
        ],
        duvidas: [
            {
                pergunta: "Posso misturar metro quadrado e metro linear no mesmo orçamento?",
                resposta: "Pode. Cada item tem a sua unidade e o total soma tudo.",
            },
            {
                pergunta: "Dá para mandar a planta do cliente?",
                resposta:
                    "Dá. Mande o PDF ou a foto da planta junto com os valores e o orçamento sai com os itens que você ditar.",
            },
            {
                pergunta: "Preciso instalar aplicativo?",
                resposta: "Não. Tudo funciona pelo WhatsApp que você já usa.",
            },
        ],
    },
    {
        ramo: RamoAtividade.CLIMATIZACAO,
        endereco: "orcamento-para-instalacao-de-ar-condicionado",
        nome: "Ar-condicionado",
        titulo: "Orçamento de instalação de ar-condicionado pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de instalação, limpeza e manutenção de ar-condicionado em PDF com a sua marca. Mande por áudio no WhatsApp e receba o total pronto.",
        chamada: "Orçamento de instalação de ar-condicionado em menos de um minuto",
        abertura:
            "BTUs, metros de tubulação, suporte e dreno. Mande o que vai no serviço e o FechaDin monta o orçamento, com cada item e o total calculado.",
        pedido: "Orçamento pra Patrícia: instalação de split 12 mil BTUs 650, tubulação extra 4 metros a 90, suporte 120. Limpeza de outro split 9 mil, 180.",
        cliente_exemplo: "Patrícia Gomes",
        itens: [
            {
                descricao: "Instalação de split 12.000 BTUs (até 3 m de tubulação)",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 65_000,
            },
            { descricao: "Tubulação extra", quantidade: 4, unidade: "m", valor_unitario_centavos: 9_000 },
            { descricao: "Suporte da condensadora", quantidade: 1, unidade: "un", valor_unitario_centavos: 12_000 },
            { descricao: "Limpeza de split 9.000 BTUs", quantidade: 1, unidade: "un", valor_unitario_centavos: 18_000 },
        ],
        pagamento: "Pix ou cartão na conclusão.",
        observacoes: "Ponto elétrico dedicado por conta do cliente. Garantia de 90 dias na instalação.",
        checklist: [
            "Potência do aparelho (BTUs) e modelo",
            "Metros de tubulação inclusos e o valor do metro extra",
            "Suporte, dreno e ponto elétrico",
            "Garantia da instalação",
        ],
        duvidas: [
            {
                pergunta: "Faço muita limpeza e manutenção. Vale a pena?",
                resposta:
                    "Vale. Serviço curto também merece orçamento bonito: o cliente aprova pelo link e você fica sabendo quando ele abrir.",
            },
            {
                pergunta: "Posso mandar a foto do local da condensadora?",
                resposta: "Pode. A foto entra no orçamento junto com o item da instalação.",
            },
            {
                pergunta: "Quanto custa?",
                resposta:
                    "Tem plano grátis para começar, sem cartão. Os planos pagos e o que cada um libera estão na página de preços.",
            },
        ],
    },
    {
        ramo: RamoAtividade.JARDINAGEM,
        endereco: "orcamento-para-jardinagem",
        nome: "Jardinagem",
        titulo: "Orçamento de jardinagem e paisagismo pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de jardinagem, poda e paisagismo em PDF com a sua marca: grama, mudas, manutenção mensal e mão de obra, feito pelo WhatsApp.",
        chamada: "Orçamento de jardim pronto direto do quintal do cliente",
        abertura:
            "Metro de grama, mudas, terra, poda e manutenção. Fale o que vai no serviço e mande um orçamento profissional antes de guardar as ferramentas.",
        pedido: "Orçamento pra dona Célia: plantio de grama esmeralda 60 metros a 22, 12 mudas de buxinho a 35, terra adubada 15 sacos a 18. Manutenção mensal 280.",
        cliente_exemplo: "Célia Martins",
        itens: [
            {
                descricao: "Plantio de grama esmeralda (com a grama)",
                quantidade: 60,
                unidade: "m²",
                valor_unitario_centavos: 2_200,
            },
            { descricao: "Muda de buxinho", quantidade: 12, unidade: "un", valor_unitario_centavos: 3_500 },
            { descricao: "Terra adubada (saco 20 kg)", quantidade: 15, unidade: "un", valor_unitario_centavos: 1_800 },
            {
                descricao: "Manutenção mensal (primeiro mês)",
                quantidade: 1,
                unidade: "mês",
                valor_unitario_centavos: 28_000,
            },
        ],
        pagamento: "Implantação: 50% na aprovação e 50% na conclusão. Manutenção: todo dia 10.",
        observacoes: "Retirada de resíduos inclusa. Rega nos primeiros 15 dias por conta do cliente.",
        checklist: [
            "Área de plantio e tipo de grama",
            "Quantidade e espécie de cada muda",
            "Insumos: terra, adubo, pedras",
            "Manutenção: frequência e valor mensal",
        ],
        duvidas: [
            {
                pergunta: "Dá para orçar a manutenção mensal?",
                resposta: 'Dá. Coloque como item com a unidade "mês" e o valor da visita ou do pacote.',
            },
            {
                pergunta: "Posso mandar fotos do jardim antes do serviço?",
                resposta: "Pode. As fotos entram no orçamento e mostram ao cliente o que vai mudar.",
            },
            {
                pergunta: "Meu cliente é mais velho e não usa e-mail. Funciona?",
                resposta: "Funciona. Você encaminha o PDF ou o link pelo próprio WhatsApp.",
            },
        ],
    },
    {
        ramo: RamoAtividade.LIMPEZA,
        endereco: "orcamento-para-servico-de-limpeza",
        nome: "Limpeza",
        titulo: "Orçamento de serviço de limpeza pelo WhatsApp - FechaDin",
        descricao:
            "Orçamento de limpeza pós-obra, residencial e de estofados em PDF com a sua marca, por metro quadrado, diária ou peça, feito pelo WhatsApp.",
        chamada: "Orçamento de limpeza enviado enquanto o cliente ainda está na conversa",
        abertura:
            "Quem pede orçamento de limpeza costuma pedir para várias empresas. Responda primeiro: mande a metragem e os serviços por áudio e envie o PDF em menos de um minuto.",
        pedido: "Orçamento pro condomínio Solar: limpeza pós-obra de apartamento 90 metros a 12, limpeza de 2 sofás de 3 lugares a 180, vidros 160.",
        cliente_exemplo: "Condomínio Solar",
        itens: [
            { descricao: "Limpeza pós-obra", quantidade: 90, unidade: "m²", valor_unitario_centavos: 1_200 },
            {
                descricao: "Higienização de sofá 3 lugares",
                quantidade: 2,
                unidade: "un",
                valor_unitario_centavos: 18_000,
            },
            {
                descricao: "Limpeza de vidros e esquadrias",
                quantidade: 1,
                unidade: "un",
                valor_unitario_centavos: 16_000,
            },
        ],
        pagamento: "Pix na conclusão do serviço.",
        observacoes: "Produtos e equipamentos inclusos. Equipe de 3 pessoas, 1 dia de trabalho.",
        checklist: [
            "Metragem ou número de cômodos",
            "Tipo de limpeza: pós-obra, pesada, de manutenção",
            "Itens avulsos: estofados, vidros, área externa",
            "Produtos inclusos, equipe e duração",
        ],
        duvidas: [
            {
                pergunta: "Dá para cobrar por diária?",
                resposta: 'Dá. Use a unidade "diária" e a quantidade de dias. O total sai calculado.',
            },
            {
                pergunta: "Atendo empresas. Posso pôr o CNPJ do cliente?",
                resposta: "Pode. Os dados do cliente entram no orçamento, inclusive CPF ou CNPJ.",
            },
            {
                pergunta: "Fico sabendo se o cliente abriu?",
                resposta: "Fica. Você recebe o aviso no WhatsApp quando ele abre o link e quando aprova.",
            },
        ],
    },
];

export const buscarRamo = (endereco: string) => RAMOS.find((conteudo) => conteudo.endereco === endereco);

export const montarCaminhoRamo = (conteudo: ConteudoRamo) => `/${conteudo.endereco}/`;
