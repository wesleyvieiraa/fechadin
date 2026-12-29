import type { TemplateWhatsapp } from "./whatsapp";

const TEXTOS: Record<TemplateWhatsapp, string> = {
    codigo_verificacao: "{{1}} é o seu código do FechaDin. Não passe para ninguém.",
    orcamento_visualizado:
        "Seu orçamento foi aberto: {{1}} visualizou o orçamento {{2}}. Acompanhe pela plataforma do FechaDin.",
    orcamento_aprovado: "Boa notícia: {{1}} aprovou o orçamento {{2}}. Veja os detalhes na plataforma do FechaDin.",
    alteracao_solicitada:
        "Pedido de alteração: {{1}} pediu uma mudança no orçamento {{2}}. Veja o pedido na plataforma do FechaDin.",
    pagamento_recebido:
        "Pagamento recebido: {{1}} pagou {{2}}, do orçamento {{3}}. Veja o saldo na plataforma do FechaDin.",
    teste_terminou:
        "Seu teste do plano {{1}} no FechaDin terminou. Para continuar fazendo orçamentos depois de {{2}}, assine pelo endereço {{3}} e siga trabalhando normalmente.",
    fatura_vencendo:
        "Sua fatura do plano {{1}} no FechaDin, de {{2}}, está em aberto. Pague até {{3}} pelo endereço {{4}} para não parar seus orçamentos.",
    fatura_em_aberto:
        "Sua fatura do FechaDin ({{1}}), de {{2}}, vence em {{3}}. Use o endereço {{4}} para fazer o pagamento até o vencimento.",
    assinatura_bloqueada:
        "Sua assinatura do plano {{1}} no FechaDin está parada por falta de pagamento. Regularize pelo endereço {{2}} para voltar a fazer orçamentos.",
    conta_inativa:
        "Sua conta no FechaDin está sem uso e será excluída em {{1}}, com os orçamentos e os dados. Para manter a conta, entre na plataforma pelo endereço {{2}} ou responda esta mensagem.",
};

/** Texto do template com as variáveis no lugar, para o canal que não usa templates aprovados. */
export const preencherTemplate = (template: TemplateWhatsapp, parametros: string[]): string => {
    return TEXTOS[template].replace(/\{\{(\d)\}\}/g, (_, posicao) => parametros[Number(posicao) - 1] ?? "");
};
