# Crud - Chamadas à API

Cada domínio tem um arquivo `<entidade>.crud.ts` com **todas** as chamadas HTTP daquele recurso. Nunca chame o Axios em componente, página ou hook de query: importe a função do crud.

Todas usam a instância `api` de `crud/api.ts` (base `Constants.baseUrl` = `VITE_API_URL + "/web"`, `withCredentials: true` para o cookie de sessão). Não configure headers de autenticação aqui. A exceção é `orcamento-publico.crud.ts`, que usa a `apiPublica` (`/publico`, sem cookie).

## Estrutura de um Arquivo Crud

```ts
import type { DadosOrcamento, FiltrosListagem, Orcamento, PaginaResultado } from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosListagem) => {
    const resposta = await api.post<PaginaResultado<Orcamento>>("/orcamentos/list", filtros);

    return resposta.data;
};

export const get = async (orcamentoId: string) => {
    const resposta = await api.get<Orcamento>(`/orcamentos/${orcamentoId}`);

    return resposta.data;
};

export const create = async (dados: DadosOrcamento) => {
    const resposta = await api.post<Orcamento>("/orcamentos", dados);

    return resposta.data;
};

export const update = async (orcamentoId: string, dados: DadosOrcamento) => {
    const resposta = await api.patch<Orcamento>(`/orcamentos/${orcamentoId}`, dados);

    return resposta.data;
};

export const destroy = async (orcamentoId: string) => {
    await api.delete(`/orcamentos/${orcamentoId}`);
};

export const gerarPdf = async (orcamentoId: string) => {
    const resposta = await api.post<Orcamento>(`/orcamentos/${orcamentoId}/gerar-pdf`);

    return resposta.data;
};
```

Importe como namespace: `import * as OrcamentoCrud from "../crud/orcamento.crud";` → `OrcamentoCrud.get(orcamentoId)`.

## Verbos HTTP

| Operação          | Método   | Rota                                            |
| ----------------- | -------- | ----------------------------------------------- |
| Listar (paginado) | `POST`   | `/<recurso>/list` (filtros e paginação no body) |
| Buscar um         | `GET`    | `/<recurso>/{id}`                               |
| Criar             | `POST`   | `/<recurso>`                                    |
| Atualizar         | `PATCH`  | `/<recurso>/{id}`                               |
| Excluir           | `DELETE` | `/<recurso>/{id}`                               |
| Ação              | `POST`   | `/<recurso>/{id}/<acao>`                        |

## Regras

- **Sem `try/catch` no crud:** devolva a Promise; quem chama (a query/mutation) trata o erro.
- Devolva `resposta.data` já tipado com os tipos do `@fechadin/shared`.
- Nomes: `getLista`, `get`, `create`, `update`, `destroy` para o CRUD; ações em pt-BR (`gerarPdf`, `aprovar`, `reenviar`).
- Upload de arquivo grande: peça a URL pré-assinada à API e envie o arquivo direto para o S3 (não passe o binário pela API). O logo é exceção: passa pela API, que recorta a imagem.
- O link público do orçamento usa outro arquivo (`publico.crud.ts`) com a base `/publico`.
