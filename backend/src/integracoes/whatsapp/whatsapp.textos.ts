import type { TemplateWhatsapp } from "./whatsapp";

const TEXTOS: Record<TemplateWhatsapp, string> = {
    codigo_verificacao: "{{1}} é o seu código do FechaDin. Não passe para ninguém.",
    orcamento_visualizado: "{{1}} abriu o orçamento {{2}}.",
    orcamento_aprovado: "{{1}} aprovou o orçamento {{2}}.",
    alteracao_solicitada: "{{1}} pediu uma alteração no orçamento {{2}}. Veja o pedido na plataforma.",
    teste_terminou:
        "Seu teste do plano {{1}} no FechaDin terminou. Para continuar fazendo orçamentos depois de {{2}}, assine aqui: {{3}} .",
    fatura_vencendo:
        "Sua fatura do plano {{1}} no FechaDin, de {{2}}, está em aberto. Pague até {{3}} para não parar seus orçamentos: {{4}} .",
    fatura_em_aberto: "Sua fatura do FechaDin ({{1}}), de {{2}}, vence em {{3}}. Pague por aqui: {{4}} .",
    assinatura_bloqueada:
        "Sua assinatura do plano {{1}} no FechaDin está parada por falta de pagamento. Volte a fazer orçamentos por aqui: {{2}} .",
    conta_inativa:
        "Sua conta no FechaDin está sem uso e será excluída em {{1}}, com os orçamentos e os dados. Para manter a conta, entre na plataforma ou mande uma mensagem aqui: {{2}} .",
};

/** Texto do template com as variáveis no lugar, para o canal que não usa templates aprovados. */
export const preencherTemplate = (template: TemplateWhatsapp, parametros: string[]): string => {
    return TEXTOS[template].replace(/\{\{(\d)\}\}/g, (_, posicao) => parametros[Number(posicao) - 1] ?? "");
};
