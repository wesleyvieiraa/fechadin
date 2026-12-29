/** Empresas que recebem dados para o serviço funcionar, listadas na política de privacidade e no DPA. */
export const SUBOPERADORES = [
    {
        nome: "Amazon Web Services",
        para: "Servidor, banco de dados, arquivos, backups e envio de e-mail",
        onde: "Estados Unidos",
    },
    { nome: "Cloudflare", para: "Entrega do site e proteção do tráfego", onde: "Rede global" },
    {
        nome: "Meta (WhatsApp)",
        para: "Receber e enviar as mensagens do WhatsApp",
        onde: "Estados Unidos e outros países",
    },
    {
        nome: "OpenAI",
        para: "Transcrever áudios, montar orçamentos e buscar preços no catálogo com IA",
        onde: "Estados Unidos",
    },
    { nome: "Anthropic", para: "Montar orçamentos e ler tabelas de preço com IA", onde: "Estados Unidos" },
    {
        nome: "Asaas",
        para: "Cobrar os planos pagos e, no pagamento pelo link, cobrar os clientes de quem usa o FechaDin",
        onde: "Brasil",
    },
    { nome: "Sentry", para: "Registro de erros do sistema, sem conteúdo de mensagens", onde: "Fora do Brasil" },
];
