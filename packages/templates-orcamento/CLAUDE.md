# @fechadin/templates-orcamento

Componentes React que desenham o orçamento. São usados em dois lugares e precisam dar **exatamente** o mesmo resultado:

1. **Editor de template** na plataforma (preview ao vivo).
2. **Worker de PDF**: renderiza o componente em HTML (`renderToStaticMarkup`) e converte com o Playwright (Chromium), uma vez em cada formato.

O link público (`/o/:token`) não usa estes componentes: tem tela própria para o celular, em `frontend/src/app/pages/publico/`, e oferece o PDF para baixar.

O critério de aceite é: o preview na plataforma é idêntico ao PDF gerado.

## Formatos

Todo orçamento sai em dois PDFs com o mesmo conteúdo (`FormatoPdf`, no `@fechadin/shared`):

| Formato   | Folha        | Diferença                                                                              |
| --------- | ------------ | -------------------------------------------------------------------------------------- |
| `a4`      | 210 x 297 mm | Para imprimir e abrir no computador                                                    |
| `celular` | 108 x 192 mm | Uma coluna e letra maior em relação à folha; as tabelas viram blocos (`ItensEmTabela`) |

As medidas ficam em `folhas.ts`, usadas pelo `@page` e pela prévia. O que muda no celular fica em `ESTILOS_CELULAR` (`estilos.ts`), depois dos layouts. Layout novo ou mudado: confira os dois formatos.

## Layouts

Quatro layouts, todos nos dois formatos. Em todos a empresa escolhe cor principal, cor secundária, fonte, logo e os campos visíveis (documento do cliente, validade, condições de pagamento, QR Code Pix, assinatura, observações).

| Layout (`LayoutTemplate`) | Visual                                                                   |
| ------------------------- | ------------------------------------------------------------------------ |
| `moderno` (padrão)        | Faixa na cor da marca no topo, itens em blocos, total em destaque        |
| `classico`                | Logo à esquerda, dados da empresa à direita, tabela de itens tradicional |
| `minimalista`             | Preto e branco com um único detalhe de cor e muito espaço em branco      |
| `catalogo`                | Cada item com foto grande ao lado da descrição                           |

Falta só o **QR Code Pix**. As opções (layouts, fontes, campos) ficam no `@fechadin/shared`; a família de cada fonte, em `fontes.ts`. Sem cor secundária, valem os tons neutros de `estilos.ts`.

## Regras

- **Todo `.tsx` começa com `/** @jsxRuntime automatic */`**: o `tsx` não aplica o `jsx` do tsconfig a outro pacote, e sem a linha o worker falha com "React is not defined" (os testes não acusam).
- Quem renderiza carrega a fonte escolhida (pesos 400 a 700): o front importa as três do `@fontsource`, e `orcamento-pdf.util.ts` embute a do orçamento. Fonte nova entra nos dois lados.
- No navegador, a folha fica num shadow DOM (`PreviaModelo.tsx`), que também repete o que só existe no papel (`@page`: margem de baixo, rodapé, altura da marca d'água). Mudou o `@page`, mude lá.
- **Componentes puros:** recebem tudo por props (dados da versão do orçamento + configuração do template + URLs já assinadas das imagens) e não fazem requisição, não usam hooks de dados, não leem `window` nem `document`. Assim rodam no navegador e no Node.
- **Estilo autocontido:** CSS inline ou uma folha de estilo gerada pelo próprio pacote (sem CSS Modules do app, sem tokens da plataforma). As cores vêm da configuração do template da empresa. Use `@page` e unidades de impressão.
- **Fontes** limitadas a uma lista fixa (no `@fechadin/shared`), embutidas para o PDF sair igual em qualquer máquina.
- **Valores já calculados:** os totais vêm prontos da versão do orçamento (centavos); o componente só formata (`formatarCentavos`). Nunca some valores aqui; o valor cheio de um item com desconto vem de `calcularValorItem`.
- **Marca d'água** do plano grátis é uma prop (`comMarcaDagua`), decidida pelo backend.
- Cada layout é um componente (`LayoutModerno.tsx`...) e o ponto de entrada `TemplateOrcamento` escolhe pelo `layout`.
- Mudança visual em layout = conferir o preview e o PDF lado a lado.
