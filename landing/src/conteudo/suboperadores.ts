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
    { nome: "OpenAI", para: "Transcrever áudios e montar orçamentos com IA", onde: "Estados Unidos" },
    { nome: "Anthropic", para: "Montar orçamentos com IA", onde: "Estados Unidos" },
    { nome: "Asaas", para: "Cobrança dos planos pagos, quando a cobrança começar", onde: "Brasil" },
    { nome: "Sentry", para: "Registro de erros do sistema, sem conteúdo de mensagens", onde: "Fora do Brasil" },
];
