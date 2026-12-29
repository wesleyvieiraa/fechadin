import type { SituacaoLink } from "../enums/situacao-link";
import type { StatusOrcamento } from "../enums/status-orcamento";
import type { PagamentoPublico } from "./cobranca";
import type { AparenciaOrcamento, ConteudoOrcamento } from "./orcamento";

/** Conteúdo da versão sem o contato nem o documento do cliente. */
export type ConteudoPublico = Omit<ConteudoOrcamento, "cliente"> & { cliente: { nome: string } };

/** Resposta do link público; fora de `disponivel`, só identifica a empresa. */
export type OrcamentoPublico =
    | {
          situacao: typeof SituacaoLink.DISPONIVEL;
          status: StatusOrcamento;
          conteudo: ConteudoPublico;
          aparencia: Pick<AparenciaOrcamento, "cor_principal" | "logo_url">;
          /** `null` enquanto ninguém aprovou. */
          aprovacao: { nome: string; aprovado_em: string } | null;
          /** URL temporária; `null` enquanto o PDF está sendo gerado. */
          pdf_url: string | null;
          /** O mesmo orçamento na folha para celular; `null` também nas versões geradas antes de ela existir. */
          pdf_celular_url: string | null;
          com_marca_dagua: boolean;
          /** `null` antes da aprovação e quando não se paga pelo link. */
          pagamento: PagamentoPublico | null;
      }
    | {
          situacao: typeof SituacaoLink.ATUALIZADO | typeof SituacaoLink.VENCIDO;
          empresa: Pick<ConteudoOrcamento["empresa"], "nome" | "telefone">;
      };
