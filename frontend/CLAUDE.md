# frontend

Plataforma do tenant (`app.fechadin.com.br`): login e cadastro, painel com as três métricas, orçamentos, clientes, editor de template com preview ao vivo, assinatura, configurações, privacidade, e a rota pública do orçamento (`/o/:token`). SPA instalável como PWA, consumindo a API em `/web` (e `/publico` no link do orçamento).

> Convenções globais (nomenclatura, idioma, comentários, centavos, git) estão no `CLAUDE.md` da raiz. Este arquivo e os `CLAUDE.md` de `src/app/*` cobrem as SPAs; o `frontend-admin` segue os mesmos padrões.

## Comandos

```bash
pnpm dev          # Vite em http://localhost:5173
pnpm build        # typecheck + build de produção (dist/)
pnpm typecheck
pnpm test         # Vitest
pnpm preview:pwa  # build + preview em http://localhost:4173, com o service worker
pnpm gerar-icones # refaz os ícones do PWA a partir de public/icone-app.svg
```

`.env`: `VITE_API_URL` (URL da API, ex.: `http://localhost:3333`) e `VITE_LANDING_URL` (o cadastro fica na landing), lidas só em `utils/Constants.ts`. Variável nova no `.env` exige reiniciar o `pnpm dev`.

## Stack

- **React 19** com componentes funcionais e hooks. Nada de class component.
- **React Router** (pacote `react-router`, modo declarativo: `BrowserRouter` + `Routes`/`Route`, `useNavigate`, `useParams`).
- **TanStack Query** - todo estado vindo da API (cache, carregamento, erro, invalidação). Não há Redux: a sessão é a query do usuário logado.
- **React Hook Form + Zod** (`@hookform/resolvers/zod`) com os schemas do `@fechadin/shared` - os mesmos que o backend valida.
- **Axios** - instância única em `crud/api.ts`, com `withCredentials` (cookie de sessão `httpOnly`).
- **CSS Modules** (`*.module.css` em `styles/`) + tokens em CSS variables (`styles/main.css`).
- **Socket.IO client** - só em `queries/useTempoReal.ts`.
- **PWA** (`vite-plugin-pwa`, ver "PWA" abaixo).
- **Fontes** servidas pela aplicação (`@fontsource`, importadas no `main.tsx`). **Ícones:** `lucide-react`. **Alertas:** `sweetalert2`, só via `utils/alerts.ts`. O `sweetalert2` já está no `frontend-admin` e entra aqui com a primeira tela que usar; por enquanto `alerts.ts` tem só `extrairMensagemErro`.

## Estrutura de Pastas

```
src/
├── main.tsx            # createRoot + estilos globais
├── App.tsx             # QueryClientProvider + BrowserRouter + Rotas
└── app/
    ├── components/     # Design system e componentes compartilhados   → components/CLAUDE.md
    ├── crud/           # Funções de chamada à API, uma por endpoint     → crud/CLAUDE.md
    ├── hooks/          # Hooks de UI que não são de dados (useContagem, useDebounce, useRascunho)
    ├── pages/          # Telas: auth/, publico/, home/<modulo>/          → pages/CLAUDE.md
    ├── queries/        # TanStack Query: chaves, hooks, invalidação      → queries/CLAUDE.md
    ├── router/         # Rotas.tsx (guarda de sessão, lazy loading)
    ├── styles/         # main.css (tokens) + *.module.css               → styles/CLAUDE.md
    └── utils/          # Constants, Types, alerts, formatação de tela    → utils/CLAUDE.md
```

## Convenções de Código

- **Um componente por arquivo**, `PascalCase`, sempre `export default function NomeDoComponente()`.
- Helpers, handlers e funções de crud em `camelCase`, sempre arrow function (`const salvarOrcamento = async () => {}`).
- Variáveis e funções em `camelCase`; **dados da API em `snake_case`** (`orcamento.total_centavos`); props de componente em `camelCase` (`textoApoio`, `aoConfirmar`).
- Nomes descritivos, sem uma letra nem abreviação (`erro`, não `e`; `resposta`, não `res`); exceção: `i`/`j` em laço.
- Separe as fases (setup → ação → retorno) com linha em branco; linha em branco antes do `return`.
- **Listas fixas vêm do `@fechadin/shared`** (status, layouts, UFs); o visual delas (rótulo, cor) fica em `utils/Types.ts`. Nada de rota só para alimentar select.
- **Obrigatório na tela = obrigatório no schema compartilhado.** O asterisco do campo sai do schema, não é decidido na tela.
- **Dinheiro:** a API trafega centavos; a máscara/formatação é só de exibição (`formatarCentavos` do `@fechadin/shared`).
- **Sem `console.log`** (o lint bloqueia); erros da API pelos alertas de `utils/alerts.ts`.
- `noindex` em toda a aplicação (já no `index.html`).

## PWA

- Manifest e service worker gerados pelo `vite-plugin-pwa` (`vite.config.ts`, modo `generateSW`). O service worker só guarda os arquivos do build (precache); não há `runtimeCaching`, então a API nunca passa pelo cache. Navegações para `/o/`, `/web/` e `/publico/` sempre vão à rede.
- `registerType: "prompt"`: a versão nova fica esperando e o `AvisoNovaVersao` oferece "Atualizar" (verifica a cada hora). O botão busca a última versão publicada antes de ativar (`utils/versao-nova.ts`); sem isso, dois deploys seguidos fazem o aviso voltar depois de atualizar. Ele é montado só fora do link público, e o `main.tsx` tira o `<link rel="manifest">` em `/o/`, para o cliente final não ver "Instalar FechaDin".
- "Instalar aplicativo" fica no menu lateral, no computador, e no cabeçalho, no celular, onde a Ajuda abre por Ajustes (`components/BotaoInstalar.tsx` + `utils/instalacao.ts`). No Chrome e no Edge abre o diálogo do navegador, guardado do evento `beforeinstallprompt` pelo `main.tsx`; no iPhone, no iPad e no Safari do Mac mostra os passos; some com o aplicativo instalado ou sem suporte. No `pnpm dev` não há manifest, então no Chrome o botão só aparece no `pnpm preview:pwa` ou em produção.
- Ícones em `public/` (`pwa-*.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon.ico`), gerados de `public/icone-app.svg` pelo `@vite-pwa/assets-generator` (`pwa-assets.config.ts`). Mudou o símbolo da marca: atualize o SVG e rode `pnpm gerar-icones`.
- O service worker não roda no `pnpm dev`; teste com `pnpm preview:pwa` (porta 4173, fora do CORS da API local, então só as telas sem sessão carregam dados).

## Padrão de uma Tela que Busca Dados

```tsx
export default function OrcamentosPage() {
    const { data: orcamentos, isPending, isError, refetch } = useListaOrcamentos(filtros);

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={refetch} />;
    }

    return <TabelaOrcamentos orcamentos={orcamentos.data} />;
}
```

Nunca `useEffect` + `useState` para buscar dado da API: use o hook de `queries/`. Mutação com `useMutation` (via hook de `queries/`), que invalida as chaves afetadas no `onSuccess`.

## Sessão

- `useUsuarioLogado()` (`GET /web/sessao`) é a fonte da sessão: `null` sem login. `router/Rotas.tsx` é o guarda e depois do login volta à página pedida.
- Um 401 em qualquer chamada limpa a sessão local (interceptor em `crud/api.ts`); entrada e saída usam `definirSessao` de `queries/sessao.ts`.
- `/entrar` tem duas formas: e-mail e senha, ou código no WhatsApp. `/redefinir-senha` manda o código por e-mail ou WhatsApp com o mesmo `FormularioCodigo`; o código conferido devolve um token de uso único, e o `FormularioSenhaNova` troca a senha com ele. A contagem do reenvio (`useContagem`) só mostra o `aguardar_segundos` do servidor, que também vem no 429.

## Design

A fonte de verdade visual é o `frontend/DESIGN.md` (tokens, tipografia, componentes, carimbos de status, estados de tela), derivado da marca em `docs/brand-guidelines.md` (direção "Grafite e laranja"). Todo texto de tela segue a seção "Voz e Tom" da marca. Reutilize os componentes de `components/`.

**Capricho é requisito, não extra.** Toda tela nova ou alterada, antes de ser entregue:

1. Foi comparada com o `DESIGN.md` e com a tela de referência no canvas (link no topo do `DESIGN.md`), página C.
2. Tem hover, foco e pressionado em tudo que é clicável, e movimento sutil na entrada e na troca de conteúdo (seção "Interação e Movimento").
3. Está centralizada e equilibrada em 1920px, e não só sem quebrar em 375, 768 e 1280px.
4. Teve os estados vazio, carregando e erro vistos no navegador, no tema claro e no escuro.

## Quando em Dúvida

| Situação                                  | Onde olhar                               |
| ----------------------------------------- | ---------------------------------------- |
| Nova chamada de API                       | `src/app/crud/CLAUDE.md`                 |
| Buscar/alterar dado da API numa tela      | `src/app/queries/CLAUDE.md`              |
| Usar/criar componente                     | `src/app/components/CLAUDE.md`           |
| Nova página, módulo ou formulário         | `src/app/pages/CLAUDE.md`                |
| Enum, schema, tipo compartilhado          | `packages/shared/CLAUDE.md`              |
| Cor/rótulo de status, URL da API, alertas | `src/app/utils/CLAUDE.md`                |
| Estilos, tokens, responsivo               | `src/app/styles/CLAUDE.md` e `DESIGN.md` |
| Preview do orçamento                      | `packages/templates-orcamento/CLAUDE.md` |
