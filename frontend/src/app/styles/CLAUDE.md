# Styles - CSS Modules + Tokens

O estilo tem três camadas. Antes de escrever CSS novo, veja se já existe token, classe global ou componente - e siga o `DESIGN.md` (fonte de verdade visual).

| Camada                | Onde                            | Papel                                                                       |
| --------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| Tokens                | `main.css` (`:root`)            | Cores, tipografia, espaçamentos, raios, sombras e durações em CSS variables |
| Globais               | `main.css`                      | Reset, `body`, text styles (`.ds-*`) e utilitários mínimos                  |
| Escopo por componente | `<Nome>.module.css` nesta pasta | Layout de um componente ou página                                           |

O bloco `:root` é o mesmo no `frontend`, no `frontend-admin` e na `landing`: token novo ou alterado muda nos três. O tema escuro é o bloco `:root[data-tema="escuro"]` do `main.css` do `frontend`: todo alias de cor novo precisa do seu valor nele.

## Tokens

- Escala crua (`--grafite-*`, `--verde-*`, `--laranja-*`, `--vermelho-*`) + **aliases semânticos** que o código usa (`--cor-primaria`, `--cor-dinheiro`, `--cor-destaque`, `--cor-fundo`, `--cor-texto`, `--cor-borda`, `--cor-sucesso`, `--cor-erro`).
- Componentes usam os aliases, nunca a escala crua nem hex solto. Cor nova = token novo em `main.css` (e no `DESIGN.md`).
- Transições usam `--duracao-*` e `--curva-saida`; entrada e troca de conteúdo usam as classes `.ds-entrada` e `.ds-troca`.
- O orçamento (preview e PDF) **não** usa estes tokens: usa as cores do template da empresa (ver `packages/templates-orcamento/CLAUDE.md`).

## CSS Modules

- Um `<Nome>.module.css` **nesta pasta** por componente/página, pareado pelo nome (`import styles from "../styles/ListaOrcamentos.module.css"`).
- Classes em `camelCase` (`styles.container`, `styles.itemAtivo`); o Vite está configurado com `localsConvention: "camelCaseOnly"`.
- Sem `!important` (exceto sobrescrita de biblioteca, concentrada em `main.css`).
- Um espaço em volta de `:`, uma propriedade por linha, sem alinhamento lateral (Prettier).

## Responsivo

- **Mobile first:** a maior parte dos tenants usa o celular. Escreva o estilo base para 375px e acrescente `@media (min-width: ...)` para telas maiores.
- Breakpoints únicos, definidos no `DESIGN.md` (768px e 1200px).
- Nada de altura fixa em bloco com texto (use `min-height`); tabelas rolam na horizontal ou viram cartões no celular.
- Valide em 375, 768, 1280 e 1920px: nada passa da borda.
