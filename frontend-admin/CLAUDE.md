# frontend-admin

Painel administrativo do FechaDin (`admin.fechadin.com.br`): planos, clientes (empresas), assinaturas e faturas, cupons, IA (modelos, preços, cadeias de fallback, prompts, câmbio, relatórios de custo e margem), sistema (filas, webhooks, falhas) e auditoria. Consome a API em `/admin`.

> **Mesmos padrões do `frontend`.** Antes de trabalhar aqui, leia `frontend/CLAUDE.md` e o `CLAUDE.md` da pasta equivalente em `frontend/src/app/` (`components`, `crud`, `queries`, `pages`, `styles`, `utils`) - a estrutura de pastas é a mesma e as regras valem igual. Este arquivo cobre só o que é diferente.

## Comandos

```bash
pnpm dev          # Vite em http://localhost:5174
pnpm build
pnpm typecheck
```

`.env`: `VITE_API_URL` (a base fica em `VITE_API_URL + "/admin"`, em `utils/Constants.ts`).

## Diferenças em Relação à Plataforma

- **Autenticação própria:** login em duas etapas, e-mail e senha (`POST /admin/login`) e depois o **2FA (TOTP) obrigatório** (`POST /admin/login/codigo`, até 5 minutos depois), dispensado por 30 dias no navegador marcado como confiável (o `/admin/login` responde 200 com a sessão aberta em vez de 204), cookie de sessão do admin separado do cookie do tenant. Em produção fica também atrás do Cloudflare Access.
- **Permissões:** cada administrador tem um perfil de acesso e, se preciso, permissões liberadas ou negadas só para ele. O catálogo é `PERMISSOES_ADMIN`, do `@fechadin/shared`. Menu, rotas e botões usam `usePode()`; a API é a barreira real (403).
- **Auditoria:** toda ação de escrita gera registro em `auditorias` no backend; a tela não precisa fazer nada além de chamar a API, mas confirmações de ações sensíveis (bloquear empresa, mudar preço, cortesia) são obrigatórias.
- **"Entrar como cliente"** (botão no detalhe do cliente, `ModalEntrarComoCliente`): o modo "Só para ver" (padrão, `clientes.entrar`) ou "Podendo alterar" (`clientes.entrar_editando`) gera um convite de uso único e abre a plataforma em outra aba, na conta do dono, por até uma hora. A aba é aberta no clique, antes da resposta da API, para o navegador não bloquear.
- **Valores de custo de IA** aparecem em US$ e R$; dinheiro do sistema continua em centavos.
- **Bull Board** (filas) é servido pela API dentro da autenticação do admin; a tela só o incorpora.
- **Tempo real** pela sala `admin`, no caminho `/admin/tempo-real` (`useTempoRealAdmin`). O hook fica no `Layout` e leva o `notificacao.criada` (o sino ouve com `useAoReceberNotificacao`) e o `painel.atualizado`, que busca o painel de novo.
- **Alertas** (`layout/AvisoAlertas.tsx`, só com `alertas.receber`): sino no cabeçalho com a caixa compartilhada (lida por um, lida para todos), aviso no canto da tela por 10 s quando chega um novo, aviso do navegador quando a aba está fora de vista (`utils/NotificacaoNavegador.ts`, pede permissão pelo botão do sino) e `ModalTelegram` para conectar o bot. Os limites de gasto de IA ficam no cartão "Alertas de gasto" da tela Custos e margem.
- Componentes visuais seguem o mesmo design system da plataforma, mas sem PWA e sem preocupação de SEO (`noindex`).

## Shell e Componentes

O visual parte do admin da six.ia, reescrito nesta stack com o tema do FechaDin (`frontend/DESIGN.md`).

```
src/app/
├── layout/         # Layout (shell), MenuLateral, Cabecalho, MenuConfig
├── components/     # componentes base (tabela abaixo)
└── pages/
    ├── auth/       # LoginPage (/entrar)
    └── home/       # HomePage (rotas da área logada), painel/, componentes/ e um diretório por módulo
```

- **Menu:** `layout/MenuConfig.ts` é a única lista de itens; a trilha do cabeçalho sai dela. Item do menu sem rota própria em `HomePage.tsx` cai no `ModuloPendente`: ao criar o módulo, declare a rota (`/planos/*`) e tire-a da lista de pendentes.
- **Catálogo vivo:** `/componentes` mostra todos os componentes com dados de exemplo. Só existe em desenvolvimento; não entra no build.

| Componente                                 | Uso                                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Botao`                                    | `variante`: `principal`, `dinheiro`, `secundario`, `perigo`, `texto`; `carregando`                                                                      |
| `BotaoIcone`                               | Botão só com ícone; `rotulo` obrigatório (nome acessível)                                                                                               |
| `Cartao`                                   | Seção com `titulo`, `subtitulo`, `acoes`; `semEspaco` para tabela                                                                                       |
| `CartaoIndicador`                          | Métrica; `dinheiro` pinta o valor de verde                                                                                                              |
| `Carimbo`                                  | Status; `variante`: `neutro`, `marca`, `sucesso`, `alerta`, `erro`                                                                                      |
| `Aviso`                                    | Mensagem em bloco; `variante`: `neutro`, `sucesso`, `alerta`, `erro`                                                                                    |
| `CampoTexto`                               | Campo do React Hook Form (`controle` + `nome`), com exibir senha                                                                                        |
| `CampoNumero`                              | Inteiro ou `formato="moeda"` (guarda centavos); vazio vira `null`                                                                                       |
| `CampoDecimal`                             | Número com vírgula (`casas`, `prefixo`), para preço em US$ e fator; vazio vira `null`                                                                   |
| `CampoTextoLongo`                          | Área de texto; `monoespacado` para prompts                                                                                                              |
| `CampoCodigo`                              | Código de 6 dígitos, um quadrado por dígito                                                                                                             |
| `CampoOpcoes`                              | Grupo de caixas de seleção que guarda a lista dos valores marcados                                                                                      |
| `FiltroSituacao`                           | Pílulas de filtro, uma ativa, com a contagem de cada situação                                                                                           |
| `GraficoBarras`                            | Barras por dia com dica no hover e "Ver em tabela"; `inteiro` para contagens                                                                            |
| `Tabela`                                   | Controlada por quem usa: busca, ordenação, paginação, esqueleto e vazio. A tela aplica o debounce da busca. Sem `aoMudarPagina`, mostra tudo sem rodapé |
| `SelecaoSobreposicao`                      | Linha que segue a origem (perfil ou plano), libera ou nega                                                                                              |
| `CampoSelecao`, `ListaDados`, `LinkVoltar` | Lista nativa, pares de rótulo e valor, seta de voltar                                                                                                   |
| `Modal`                                    | `<dialog>` nativo; aberto enquanto estiver montado                                                                                                      |
| `ErroCarregamento`                         | Falha ao buscar dados, com "Tentar novamente"                                                                                                           |
| `Carregando`, `Logotipo`                   | Espera de página e logo                                                                                                                                 |

Alertas e confirmações: `utils/alerts.ts` (`confirmar({ ..., destrutiva: true })` para ação irreversível).

### Sessão

- `useUsuarioLogado()` (`GET /admin/sessao`) é a fonte da sessão: `null` sem login. `router/Rotas.tsx` é o guarda, e depois do login volta à página pedida.
- Um 401 em qualquer chamada limpa a sessão local (interceptor em `crud/api.ts`); login e saída usam `definirSessao` de `queries/sessao.ts`.
- **Permissão:** item restrito do menu declara `permissao` no `MenuConfig`; rota sem permissão não é registrada. Ao declarar a rota de um módulo em `HomePage.tsx`, acrescente-a em `ROTAS_PRONTAS`.
- **Exemplo de módulo completo:** `pages/home/planos/` (lista com filtros, formulário e edição).

- **Painel** (`/painel`, todo administrador logado): MRR, assinantes, cadastros, inadimplência, conversão do teste, cancelamentos e custo de IA do mês, e gráficos de cadastros e orçamentos dos últimos 30 dias (`GET /admin/painel`).
- **Cobrança** (`pages/home/cobranca/`): `/assinaturas` (`assinatura.valores`) e `/faturas` (`assinatura.faturas`) de todos os clientes, com filtro por situação na URL (`?situacao=vencida`) e contagem em cada pílula; faturas mostram o total em aberto e o vencido e reenviam a cobrança pela rota da empresa. As ações em uma assinatura continuam na tela do cliente.
- **IA** (`pages/home/ia/`, `/ia/*`): modelos e preços, tarefas (cadeia de fallback e limites), prompts por versão (criar não põe em uso; "Usar esta versão" põe), câmbio (fator sobre a PTAX) e custos e margem do mês. `ia.visualizar` abre as quatro primeiras, `ia.editar` libera as ações e `ia.custos` abre o relatório.
- **Clientes** (`/empresas`): lista e detalhe, com as ações do suporte em modais (`ModalAcao` mantém o modal aberto e mostra o erro da API dentro dele). **Acessos** (`pages/home/acessos/`): perfis e administradores. **Configurações** (`/configuracoes`): padrões globais.
- **Atendimentos** (`pages/home/atendimentos/`, `/atendimentos`, `atendimentos.visualizar`): lista com filtros de situação e tipo na URL e conversa; responder e mudar a situação pedem `atendimentos.responder`. O alerta do sino abre a conversa.
- **Sistema** (`pages/home/sistema/`, `/sistema/*`): `sistema.visualizar` abre as três telas e `sistema.reprocessar` libera as ações. **Filas** mostra quantos jobs cada fila tem aguardando, rodando, agendados e com falha (sem polling: botão de atualizar) e incorpora o Bull Board num `iframe` (`/admin/sistema/bull-board/leitura/` ou `/completo/`, conforme a permissão; servido pela API com o cookie do admin). **Falhas** lista os jobs que esgotaram as tentativas, com filtro por fila na URL (`?fila=pdf`), detalhe e "Tentar de novo". **Webhooks** lista os avisos do provedor de pagamento com o estado de cada um (processado, na fila, falhou, não processado) e reprocessa os que falharam ou ficaram sem job.
- **Cupons** (`pages/home/cupons/`, `/cupons`): lista com filtro por situação na URL (`?situacao=vencido`) e contagem em cada pílula, criação, detalhe com as condições editáveis (prazo, limite, planos, ciclo, descrição) e "Quem usou". `cupons.visualizar` abre, `cupons.criar`, `cupons.editar` (inclui ativar e desativar) e `cupons.excluir` liberam as ações; só o cupom sem uso tem "Excluir".
- **Blog** (`pages/home/blog/`, `/blog/*`): **Posts** (situação na URL, `?situacao=revisar`; editor em blocos com prévia, prazo de revisão, arquivamento com destino do endereço antigo), **Temas** (fila com ordem e "Gerar agora"), **Sugestões** (texto do site ao lado do novo) e **Buscas no Google** (termo vira tema). `blog.visualizar` abre, `blog.editar` escreve e `blog.publicar` muda o site e decide sugestões. `FaixaPublicacao` mostra o deploy da landing e atualiza com o evento `blog.atualizado`.
- **Auditoria** (`pages/home/auditoria/`, `/auditoria`, `auditoria.visualizar`): ações dos administradores com filtro por área na URL (`?area=clientes`) e contagem em cada pílula, busca por administrador, registro ou IP, e modal com os campos gravados antes e depois (os alterados em destaque).

Código que for igual nos dois fronts e não for de domínio (ex.: componentes base, alertas) pode virar um pacote compartilhado em `packages/` quando a duplicação aparecer de verdade - combine antes de criar.
