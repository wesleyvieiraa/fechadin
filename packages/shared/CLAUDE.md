# @fechadin/shared

Código de domínio usado por mais de um app: backend, frontend, frontend-admin, landing e templates-orcamento. É a fonte única do que precisa ser igual dos dois lados da API.

O pacote é consumido direto do TypeScript (`exports: "./src/index.ts"`): não tem build. Tudo o que for público é reexportado em `src/index.ts`.

## O Que Entra Aqui

| Pasta/arquivo                             | Conteúdo                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/enums/`                              | Enums de domínio (status, tipos, layouts, chaves de funcionalidade, tarefas de IA, nomes de fila e de evento)            |
| `src/esquemas/`                           | Schemas Zod de formulários e payloads (`esquemaCliente`, `esquemaEdicaoOrcamento`) e os tipos inferidos (`DadosCliente`) |
| `src/tipos/`                              | Tipos das respostas da API (`Orcamento`, `PaginaResultado<T>`), do JSON da versão do orçamento e do rascunho da conversa |
| `src/constantes.ts`                       | Constantes de domínio usadas nos dois lados (limites, tamanhos de upload)                                                |
| `src/dinheiro.ts`, `src/documentos.ts`... | Formatadores e validadores puros (centavos → R$, CPF/CNPJ, telefone)                                                     |

**Não entra:** código que dependa de Node (fs, Redis, Drizzle), do navegador (DOM, React) ou de configuração de ambiente. Nada de lógica de tela nem de banco.

## Enums

Objeto `as const` com chaves em `UPPER_SNAKE_CASE` e valores em `snake_case` minúsculo, mais o tipo de mesmo nome:

```ts
export const StatusOrcamento = {
    RASCUNHO: "rascunho",
    AGUARDANDO_CONFIRMACAO: "aguardando_confirmacao",
    GERADO: "gerado",
    ENVIADO: "enviado",
    VISUALIZADO: "visualizado",
    APROVADO: "aprovado",
    ALTERACAO_SOLICITADA: "alteracao_solicitada",
    EXPIRADO: "expirado",
    PAGO_PARCIAL: "pago_parcial",
    PAGO: "pago",
} as const;

export type StatusOrcamento = (typeof StatusOrcamento)[keyof typeof StatusOrcamento];
```

- Compare sempre pela chave (`orcamento.status === StatusOrcamento.APROVADO`), nunca pela string solta.
- O backend cria o `pgEnum` a partir de `Object.values(...)`; o front mapeia o visual em `utils/Types.ts`. Valor novo = muda aqui, gera migration, ajusta o visual.
- Nunca use o `enum` do TypeScript (não combina com `verbatimModuleSyntax` nem com o Zod).

## Schemas

- Um schema por formulário/payload, nome `esquema<Coisa>` (`esquemaCliente`), tipo `Dados<Coisa>` via `z.infer`.
- Propriedades em `snake_case` (são o payload da API).
- Mensagens de erro em pt-BR, com o texto que aparece na tela (`z.string().min(1, "Informe o nome do cliente.")`).
- Dinheiro em centavos inteiros (`z.number().int().nonnegative()`).
- O mesmo schema valida o formulário no front e o body no back: obrigatório num é obrigatório no outro.

## Testes

Funções puras com teste ao lado (`dinheiro.test.ts`). `pnpm --filter @fechadin/shared test`.
