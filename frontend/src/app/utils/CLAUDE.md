# Utils - Constantes, Visual dos Enums e Alertas

O que é compartilhado globalmente pelo front e **não** é dado de domínio. Dado de domínio (enums, schemas, tipos, formatadores de dinheiro/documento) fica no `@fechadin/shared`, usado também pelo backend.

## Onde Cada Coisa Mora

| O quê                                                                                        | Onde                      |
| -------------------------------------------------------------------------------------------- | ------------------------- |
| Valores de enum (status, tipos, layouts), schemas Zod, tipos da API, formatadores de domínio | `@fechadin/shared`        |
| Visual de cada valor de enum (rótulo, variante de cor da tag)                                | `utils/Types.ts`          |
| Configuração do app (URL da API, chaves públicas, limites de upload)                         | `utils/Constants.ts`      |
| Alertas e confirmações                                                                       | `utils/alerts.ts`         |
| Tema claro/escuro (o `index.html` repete a regra antes da primeira pintura)                  | `utils/tema.ts`           |
| Instalação do PWA: `iniciar` (no `main.tsx`), forma disponível e diálogo do navegador        | `utils/instalacao.ts`     |
| Baixar a última versão publicada antes de o `AvisoNovaVersao` ativar                         | `utils/versao-nova.ts`    |
| Rascunho de formulário no navegador, por usuário, com validade de 7 dias                     | `utils/rascunho.ts`       |
| Entregar um arquivo gerado como download                                                     | `utils/baixar-arquivo.ts` |
| Formatação só de tela (tempo decorrido, iniciais, máscaras de input)                         | `utils/Utils.ts`          |
| Sentry: `iniciarMonitoramento` (no `main.tsx`) e `definirEmpresaMonitorada` (na sessão)      | `utils/monitoramento.ts`  |

Cada definição vive em **um só lugar** e nunca é declarada dentro de componente ou página.

## Constants.ts

- `Constants.baseUrl` - base da API (`VITE_API_URL + "/web"`). Todo crud parte da instância `api`, que usa este valor. Único lugar que lê `import.meta.env`.
- `Constants.urlPublica` - base do link público (`/publico`), usada pela instância `apiPublica`.
- `ANCORA_PREVIA` - âncora que abre o link público como prévia.

## Types.ts

Mapeia valor de enum → visual, com as chaves iguais aos valores do enum do `@fechadin/shared`:

```ts
import { StatusOrcamento } from "@fechadin/shared";

export const STATUS_ORCAMENTO: Record<StatusOrcamento, ConfigStatus> = {
    [StatusOrcamento.RASCUNHO]: { rotulo: "Rascunho", variante: "neutro" },
    [StatusOrcamento.ENVIADO]: { rotulo: "Enviado", variante: "alerta" },
    [StatusOrcamento.APROVADO]: { rotulo: "Aprovado", variante: "sucesso" },
    // ...
};
```

O `Record<StatusOrcamento, ...>` faz o typecheck falhar quando um status novo entra no enum sem visual.

## alerts.ts

Funções únicas para feedback (a implementação visual vem com o design):

- `alertaErroApi(erro)` - mostra `erro.response?.data?.errors?.[0]` com fallback genérico ("Não foi possível concluir. Tente novamente."); trata o 403 de funcionalidade fora do plano com o convite de upgrade.
- `alertaSucesso(mensagem)`, `alertaAviso(titulo, mensagem)`, `confirmar({ titulo, mensagem, textoConfirmar })` → `Promise<boolean>`.

Nunca chame a biblioteca de alertas direto numa tela.

## Utils.ts

Funções de formatação **só de tela** (as de domínio estão no `@fechadin/shared`). Antes de criar, procure nos dois lugares. Máscaras de input devolvem o texto formatado para exibição; o valor enviado à API é o limpo (centavos, só dígitos).
