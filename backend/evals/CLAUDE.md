# Evals da IA

Mede acerto, custo e latência de `extracao_orcamento`, `edicao_orcamento`, `resposta_catalogo`, `correspondencia_catalogo` e `importacao_catalogo` por versão de prompt e por modelo. Chama os provedores de verdade (precisa das chaves no `.env`), lê modelos, preços, prompts e PTAX do banco (`pnpm infra:up` e `db:seed`) e não grava nada em `ia_usos`.

```bash
pnpm eval                                              # da raiz: padrão de tudo
pnpm --filter @fechadin/backend evals -- --versoes todas --modelos claude-haiku-5-5,gpt-6-luna
pnpm --filter @fechadin/backend evals -- --tarefas edicao_orcamento --casos pintura --repeticoes 3
pnpm --filter @fechadin/backend evals -- --ajuda
```

Sem filtro roda a versão ativa no banco e, se ainda não publicada, a de `ia.prompts.ts` (rótulo `vN-arquivo`), cada uma com cada modelo ativo da cadeia da tarefa. Cada combinação roda um modelo só, sem fallback. O relatório sai no terminal e completo, com a saída de cada caso, em `evals/resultados/` (fora do git).

| Arquivo              | Faz                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `evals.ts`           | Linha de comando: lê as opções, roda as combinações e imprime o relatório                            |
| `caso.schemas.ts`    | Formato dos arquivos de caso (Zod)                                                                   |
| `execucao.util.ts`   | Carrega e valida os casos, monta as combinações, roda cada caso por `IaUtil.executar` e soma o custo |
| `comparacao.util.ts` | Compara o rascunho obtido com o esperado, campo a campo (puro, com teste)                            |
| `relatorio.util.ts`  | Resume e formata a tabela; grava o JSON                                                              |

## Como o acerto é medido

- O texto de entrada é montado pelas mesmas funções da conversa (`EntradaIaUtil.montarMensagens`, `montarHistorico` e `montarEdicao`), e a saída passa pelo mesmo código (`RascunhoConversaUtil.criar` e `editar`). O que se compara são os rascunhos, na ordem, com os totais de `RascunhoUtil.calcularTotais`.
- **Acerto:** o caso passa só se todos os campos baterem. **Campos:** a média da fração de campos certos, para ver melhora parcial.
- Números exatos: quantidade, preço em centavos, desconto e total.
- Descrição, nome do cliente, pagamento e observações: lista de termos que precisam aparecer, sem acento, sem caixa e sem espaços (`["pintura", "85 m²"]`). `null` exige o campo vazio.
- Unidade: igual depois de normalizar; uma lista aceita qualquer uma (`["un", ""]`).
- Telefone e documento por dígitos; e-mail sem caixa.
- Extração sem pedido e edição com intenção diferente de `"alterar"` só conferem `tem_pedido` / `intencao`, como na montagem; `"confirmar"` confere também quais orçamentos foram escolhidos.
- `recebe_pelo_link: true` no caso diz à IA que a empresa cobra pelo link; `cobranca` no orçamento esperado são as condições estruturadas (`null` quando o pagamento é por fora).
- `esperado.pergunta` (padrão `false`) reprova a pergunta que falta e a que sobra: quem pede claro não deve ser questionado.
- Custo: todas as tentativas, inclusive as que falharam, com `calcularCustoUsd` e os preços de `ia_modelos`; em reais pela PTAX e pelo fator, como em `ia_usos`.
- `resposta_catalogo` confere a decisão (uma lista aceita qualquer uma), os itens com o preço final e se há outro pedido; `correspondencia_catalogo`, o candidato escolhido em cada item (`0` é nenhum).
- `importacao_catalogo` traz `planilha` (abas já lidas) ou `foto` (tabela desenhada como imagem na hora do teste) e confere os itens depois da conversão no código.
- `catalogo_atendido: true` acrescenta a nota de que a parte do catálogo já foi atendida.

## Como acrescentar um caso

1. Um arquivo por caso em `casos/<tarefa>/<id>.json`; o `id` é o nome do arquivo (minúsculas, números e hífen).
2. Pedido real anonimizado: troque nomes, telefones, e-mails, documentos, endereços e empresas. CPF e CNPJ precisam ser válidos (use números de teste, como `529.982.247-25`).
3. `mensagens`: o texto de cada mensagem e as mídias já lidas (`audio` com a transcrição, `documento` com o texto e `nome_arquivo`, `pagina` com o texto e `url`). Imagens ainda não entram.
4. `esperado.orcamentos` é o estado final dos rascunhos, com **todos** os campos (o que não foi dito fica `null`, para pegar dado inventado). `total_centavos` e `desconto_centavos` precisam bater com os itens: o carregamento recusa o caso que não bate.
5. Na edição, `orcamentos_atuais` são os de partida (`ja_gerado: true` para o que já virou PDF) e `historico`, as mensagens anteriores dos dois lados. O esperado traz todos os que ficam em montagem, inteiros, inclusive o que não deveria mudar.
6. `proposta_modelo` é a mudança do modelo do PDF já proposta, e `esperado.modelo` (padrão: nada) o que a IA deve entender. Nas cores, deixe `valor` de fora: qualquer código válido serve.
7. `pnpm --filter @fechadin/backend test evals` valida todos os arquivos sem chamar a IA.
