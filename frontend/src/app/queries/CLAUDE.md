# Queries - TanStack Query

Todo dado da API chega às telas por hooks deste diretório. Um arquivo por domínio, `<entidade>.queries.ts`, com as chaves e os hooks de leitura (`useQuery`) e escrita (`useMutation`). O `queryClient` (opções padrão) fica em `queryClient.ts`.

## Chaves

Cada domínio exporta uma fábrica de chaves; nunca escreva a chave à mão na tela:

```ts
export const chavesOrcamento = {
    todos: ["orcamentos"] as const,
    listas: () => [...chavesOrcamento.todos, "lista"] as const,
    lista: (filtros: FiltrosListagem) => [...chavesOrcamento.listas(), filtros] as const,
    detalhes: () => [...chavesOrcamento.todos, "detalhe"] as const,
    detalhe: (orcamentoId: string) => [...chavesOrcamento.detalhes(), orcamentoId] as const,
};
```

As chaves dos clientes começam por `chavesOrcamento.todos`: invalidar os orçamentos renova também os números do cliente.

## Hooks

```ts
import * as OrcamentoCrud from "../crud/orcamento.crud";

export const useListaOrcamentos = (filtros: FiltrosListagem) => {
    return useQuery({
        queryKey: chavesOrcamento.lista(filtros),
        queryFn: () => OrcamentoCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useEditarOrcamento = (orcamentoId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosOrcamento) => OrcamentoCrud.update(orcamentoId, dados),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos }),
        onError: alertaErroApi,
    });
};
```

- Nome do hook: `use` + o que devolve (`useOrcamento`, `useListaOrcamentos`, `useEditarOrcamento`, `useAprovarOrcamento`).
- Mutação invalida as chaves afetadas no `onSuccess`; nada de atualizar estado local à mão para "refletir" a mudança.
- Erro de mutação vai para `alertaErroApi` (ou para o formulário, quando o erro é de campo).

## Sessão

O usuário logado é a query `useUsuarioLogado()` (`GET /web/sessao`). O interceptor do Axios trata o 401 limpando o cache (`queryClient.clear()`) e levando ao login. O guarda de rotas (`router/Rotas.tsx`) decide entre telas de auth e o sistema a partir dessa query.

## Tempo Real

Um único hook (`useTempoReal`, usado só no `HomePage`) conecta o Socket.IO e, para cada evento, **invalida as chaves** correspondentes - o evento é aviso, o dado vem da API:

```ts
socket.on("orcamento.gerado", ({ orcamento_id }) => {
    queryClient.invalidateQueries({ queryKey: chavesOrcamento.detalhe(orcamento_id) });
});
```

Ao (re)conectar, invalide as queries que podem ter perdido eventos. Não use `refetchInterval` para o que tem evento; a página pública, sem sessão, é a exceção.
