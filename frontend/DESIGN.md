# DESIGN.md - Design System do FechaDin

Fonte de verdade visual do `frontend`, do `frontend-admin` e da `landing`. A marca (conceito, logo, voz e tom) está em `docs/brand-guidelines.md`. As telas de referência estão no canvas "FechaDin - identidade e telas" (https://claude.ai/artifact/7s3AJaCM4H4Es5Au8C8d8Q), na página C, "Grafite e laranja". Antes de desenhar ou alterar uma tela, compare com a referência dela no canvas: composição, hierarquia, espaços e estados.

## Cores

Os valores ficam em `src/app/styles/main.css`. Componentes usam só os aliases.

| Alias                                       | Hex                               | Uso                                                                           |
| ------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| `--cor-primaria` / `-hover`                 | `#2B2D33` / `#121317`             | Botão principal, logo, menu do admin                                          |
| `--cor-dinheiro` / `-hover`                 | `#27703F` / `#1E5831`             | Valores fechados, aprovar, marcar como pago                                   |
| `--cor-destaque`                            | `#F26B1D`                         | CTA de conversão, orçamento parado, mais vendido, item ativo no menu do admin |
| `--cor-sobre-destaque`                      | `#1A1B1F`                         | Texto sobre o laranja (nunca branco)                                          |
| `--cor-numerador`                           | `#B4261C`                         | "Nº 0123"                                                                     |
| `--cor-fundo` / `--cor-superficie`          | `#EFEFEC` / `#FFFFFF`             | Página / cartão                                                               |
| `--cor-superficie-suave`                    | `#F7F7F5`                         | Cabeçalho da folha e da tabela                                                |
| `--cor-selecionado`                         | `#E8E6E1`                         | Item selecionado, fundo de ícone                                              |
| `--cor-texto` / `-secundario` / `-auxiliar` | `#1A1B1F` / `#4D4F57` / `#66686F` | Texto / apoio / placeholder                                                   |
| `--cor-borda` / `-linha` / `-campo`         | `#D8D7D2` / `#E6E5E1` / `#8C8E94` | Cartão / linha pautada / campo                                                |
| `--cor-picote`                              | `#BDBCB6`                         | Tracejado do picote                                                           |
| `--cor-sucesso` / `-fundo`                  | `#27703F` / `#E0F0E3`             | Salvo, aprovado                                                               |
| `--cor-alerta` / `-fundo`                   | `#8A3B00` / `#FFE8D6`             | Aguardando, alteração solicitada                                              |
| `--cor-erro` / `-fundo`                     | `#A11F16` / `#FBE3DF`             | Erro, expirado, ação destrutiva                                               |
| `--cor-foco`                                | `#F5A26B`                         | Halo do foco                                                                  |

O bloco `:root` é igual nos três apps: ao mudar um token, mude nos três `main.css`/`globals.css`. Dois blocos a mais trocam só os aliases:

- **Tom do admin** (`frontend-admin/src/app/styles/main.css`): mesma paleta, um grau mais escura (primária `#1A1B1F`, fundo `#E3E2DD`).
- **Tema claro é o padrão**, mesmo com o aparelho no escuro; o escuro só entra quando a pessoa escolhe no `BotaoTema`.
- **Tema escuro** (`:root[data-tema="escuro"]`, só no `frontend`): fundo `#121317`, superfície `#1F2025`, texto `#F2F1ED`, primária `#E8E6E1` com texto Tinta, dinheiro `#7FCF98` com texto Tinta. Texto sobre verde usa `--cor-sobre-dinheiro`. O que representa o papel do cliente (prévia do orçamento) fica claro nos dois temas.

## Tipografia

| Estilo                       | Fonte                   | Celular | Desktop |
| ---------------------------- | ----------------------- | ------- | ------- |
| Display                      | `--fonte-titulo` 800    | 40px    | 56px    |
| Título                       | `--fonte-titulo` 800    | 24px    | 28px    |
| Métrica                      | `--fonte-titulo` 800    | 34px    | 36px    |
| Texto                        | `--fonte-texto` 400/500 | 16px    | 16-18px |
| Legenda                      | `--fonte-texto` 400/500 | 13-14px | 13-14px |
| Número do orçamento, carimbo | `--fonte-carimbo` 700   | 14-24px | 14-24px |

Títulos com `letter-spacing: -0.02em`. Dinheiro e colunas de número com `font-variant-numeric: tabular-nums`. O admin usa 15px como texto base.

## Forma e Espaço

- Espaçamento em múltiplos de 4 (`--espaco-1` a `--espaco-16`).
- Raios: carimbo 6px, item de menu e botão de ícone 10px, botão e campo 12px, folha e modal 16px.
- Alvo de toque: 52px no padrão da plataforma, mínimo de 44px.
- Sombra só em folha de destaque (`--sombra-folha`) e no que flutua (`--sombra-flutuante`).
- Foco sempre visível: contorno escuro + halo laranja claro.
- Breakpoints: 768px e 1200px; as métricas do painel são uma folha só até 992px e três cartões acima disso; no admin, o menu vira gaveta abaixo de 992px.

## Elementos

- **Folha do talão** (orçamento, cartão com cabeçalho): branca, cabeçalho separado por picote (`2px dashed`), número em vermelho, itens em linhas pautadas, total em verde.
- **Desconto no item** (`ValorItem`): valor cheio menor, sem negrito e com risco de 1px em `--cor-texto-secundario`; ao lado, o valor com desconto em 700. Sem selo e sem cor. No PDF, o mesmo desenho; nas tabelas, um embaixo do outro.
- **Botões:** principal (grafite), dinheiro (verde), secundário (branco, borda grafite de 2px), perigo (branco, borda vermelha), texto. CTA laranja com texto Tinta só na landing e em cobrança de orçamento parado.
- **Campos:** borda de 2px, rótulo 600 em cima, erro em vermelho embaixo dizendo o que fazer.
- **Código de verificação:** um quadrado por dígito (`CampoCodigo`), com um único campo de verdade por cima.
- **Selo "Mais vendido"** (planos na landing, no cadastro e na plataforma): laranja com texto Tinta, na fonte do carimbo, sem inclinação. Nos cartões, fica sobre a borda de cima, com a borda do cartão em laranja; na lista do cadastro, ao lado do nome. Um plano por vez, marcado no admin.
- **Carimbo inclinado** (-8 graus, borda dupla verde): só em momento de conquista (aprovado, pago).

### Carimbos de Status do Orçamento

Barlow Condensed 700, maiúsculas, borda de 2px, raio 6px.

| Status                 | Borda               | Texto     | Fundo         |
| ---------------------- | ------------------- | --------- | ------------- |
| Rascunho               | tracejada `#66686F` | `#4D4F57` | -             |
| Aguardando confirmação | alerta              | alerta    | alerta-fundo  |
| Gerado                 | primária            | primária  | -             |
| Enviado                | primária            | primária  | selecionado   |
| Visualizado            | primária            | branco    | primária      |
| Aprovado               | sucesso             | sucesso   | sucesso-fundo |
| Alteração solicitada   | tracejada alerta    | alerta    | alerta-fundo  |
| Expirado               | erro                | erro      | erro-fundo    |
| Pago parcial           | tracejada dinheiro  | dinheiro  | -             |
| Pago                   | dinheiro            | branco    | dinheiro      |

## Estados da Tela

| Estado      | Visual                                                     | Texto                                              |
| ----------- | ---------------------------------------------------------- | -------------------------------------------------- |
| Vazio       | Ilustração da folha em branco + ação principal             | Convite: "Seu talão está em branco"                |
| Carregando  | Esqueleto no formato do conteúdo, pulsando                 | "Buscando seus orçamentos..."                      |
| Erro        | Cartão com borda vermelha de 2px e botão de nova tentativa | O que houve + o que fazer                          |
| Confirmação | Modal; ação destrutiva em vermelho, foco em "Cancelar"     | Pergunta com o item: "Excluir o rascunho Nº 0124?" |
| Sucesso     | Aviso curto                                                | "Orçamento enviado para Ana Paula."                |

O estado vazio fica centralizado na área de conteúdo, inclusive em 1920px.

## Interação e Movimento

A interface responde a quem usa, sem chamar atenção para si.

- **Tudo que é clicável tem três estados além do normal:** hover (fundo ou borda mudam um tom), foco (contorno padrão) e pressionado. Vale para ícones soltos, voltar, filtros, linhas de tabela e itens de menu. Ícone de direção acompanha o hover deslizando até 3px.
- **Campos** escurecem a borda no hover; a mensagem de erro entra com movimento curto.
- **Durações:** `--duracao-rapida` (0,12s) para pressionar, `--duracao-media` (0,2s) para hover e troca de valor, `--duracao-entrada` (0,32s) para conteúdo que surge, com `--curva-saida`. Nada passa de 0,5s, exceto o desenho do talão vazio e os indicadores de espera.
- **Entrada de conteúdo:** `.ds-entrada` (sobe e aparece); em lista, `--ordem` escalona os itens. Valor que muda no lugar: `.ds-troca`.
- Anime só `transform`, `opacity`, cor e sombra. Sem quique, sem repetição e sem atrasar a ação de quem usa.
- `prefers-reduced-motion` desliga tudo (já tratado em `main.css`).

## Painel da Plataforma (desktop)

Menu branco de 232px com o botão "Novo orçamento" no topo, item ativo em `--cor-selecionado`, conteúdo de até 1160px, centralizado na área ao lado do menu. Formulário e detalhe usam uma coluna mais estreita (cerca de 820px), também centralizada. Listas viram tabela a partir de 1200px e cartões abaixo disso. No celular, a ação principal de formulário e detalhe fica presa à base (`BarraAcoes`).

## Admin

Menu lateral grafite de 264px (72px recolhido), item ativo em laranja com texto Tinta, cabeçalho branco fixo com a trilha da página. Detalhes em `frontend-admin/CLAUDE.md`.
