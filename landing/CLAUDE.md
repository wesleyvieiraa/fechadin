# landing

Site público do FechaDin (`fechadin.com.br`), o único front indexado pelo Google. Next.js (App Router) com `output: "export"`: cada página sai como HTML estático e é publicada no Cloudflare Pages.

> Convenções globais no `CLAUDE.md` da raiz. Textos de marketing seguem o posicionamento da spec ("Orçou, FechaDin.", "Do orçamento ao dinheiro no bolso."); a marca é sempre escrita **FechaDin**.

## Comandos

```bash
pnpm dev          # http://localhost:3000
pnpm build        # gera out/ (HTML estático)
pnpm typecheck
```

## Restrições da Exportação Estática

- **Nada que precise de servidor:** sem Server Actions, sem rotas de API, sem `cookies()`/`headers()`, sem ISR/revalidate, sem middleware. Formulários (cadastro, gerador grátis) chamam a API do backend direto do navegador.
- Rotas dinâmicas só com `generateStaticParams` (ex.: páginas por ramo e posts do blog gerados a partir de uma lista no código).
- Arquivos de metadados (`robots.ts`, `sitemap.ts`) precisam de `export const dynamic = "force-static"`.
- Imagens com `unoptimized` (sem servidor de imagem): otimize os arquivos antes de colocar em `public/`.

## Estrutura

```
src/app/
├── layout.tsx         # <html lang="pt-BR">, metadata padrão
├── page.tsx           # início
├── robots.ts / sitemap.ts
└── <pagina>/page.tsx  # precos, como-funciona, orcamento-para-<ramo>, gerador-de-orcamento, modelos, blog, termos, privacidade, cookies
```

URLs em pt-BR, `kebab-case`, pensadas para SEO (`/orcamento-para-eletricista`).

`src/app/_componentes/` guarda o que é comum às páginas (cabeçalho, rodapé, `Topo`, `ListaDuvidas`, `ChamadaFinal`, `DadosEstruturados`, aviso de cookies), `src/conteudo/` os textos gerados em lote (`ramos.ts`, `posts.ts`) e `src/utils/` as chamadas à API, a origem da visita, o consentimento, a medição, o SEO e o PDF do gerador.

- **Páginas por ramo** (`[pagina_ramo]/`): uma por item de `RAMOS`, com `generateStaticParams`. Ramo novo = linha nova em `conteudo/ramos.ts`; a página, o modelo para baixar e o sitemap saem sozinhos. São entradas de busca e anúncio: a página inicial e o rodapé não listam ramos, e os exemplos das páginas gerais variam de área. Ramo sem valor no enum usa `RamoAtividade.OUTRO`.
- **Blog** (`blog/`): posts escritos no admin e lidos da API durante o build (`conteudo/posts.ts`, `GET /site/blog/posts`). API fora do ar para o build. `%5Fredirects/route.ts` gera o `_redirects` do Cloudflare com os posts arquivados. Página ou ramo novo entra em `PAGINAS_SITE` (`packages/shared`).
- **Gerador grátis e modelos:** o PDF é montado no navegador com o `jspdf` (`utils/pdf-orcamento.ts`), importado só no clique. Nada vai para a API; o schema é o `esquemaGeradorOrcamento` do `@fechadin/shared`.

- **Cadastro (`/cadastro`):** formulário com o schema do `@fechadin/shared`, depois o código do WhatsApp, com o reenvio liberado pelo `aguardar_segundos` que a API devolve. A conta só é criada com o código certo; a API já devolve o cookie de sessão e a página manda para a plataforma.
- **Rascunho do cadastro** (`utils/rascunho.ts`): fica no navegador por 7 dias, sem senha e sem aceite, e é apagado quando a conta é criada.
- **Página inicial:** uma seção por arquivo em `src/app/_inicio/`. Módulo anunciado antes de existir fica em `FUNCIONALIDADES_EM_BREVE` (`@fechadin/shared`, usado também na tela de planos da plataforma); ao lançar, tire-o da lista.
- **Documentos legais** (`termos`, `privacidade`, `cookies`, `dpa`): usam `_componentes/DocumentoLegal.tsx`; quem responde pelo serviço fica em `conteudo/responsavel.ts` e as empresas que recebem dados em `conteudo/suboperadores.ts`. Ficam com `noindex`, fora do sitemap. Ao mudar o texto de um documento, atualize a data dele em `VERSOES_DOCUMENTO` no `@fechadin/shared`: ela aparece na página, fica gravada em cada aceite e faz a plataforma pedir o aceite de novo.

## SEO (obrigatório em toda página)

- `metadata` própria com `montarMetadata` (`utils/seo.ts`): título, descrição, canonical, Open Graph e a imagem `public/compartilhar.png`.
- Dados estruturados JSON-LD quando fizer sentido (`SoftwareApplication`, `FAQPage`, `Organization`).
- Página nova entra no `sitemap.ts`.
- Lighthouse acima de 90 em performance e SEO no celular (critério de aceite do MVP); Core Web Vitals no verde. Meça o `out/` servido **com compressão** (o Cloudflare usa Brotli): sem ela, o JS do Next derruba a nota para uns 65.
- Bibliotecas pesadas (Sentry, jsPDF) entram por `import()` só quando usadas; o `@fechadin/shared` é `sideEffects: false` para o Zod não ir para páginas sem formulário.

## Medição e Consentimento

- GA4, Google Ads e Pixel da Meta só carregam **depois do consentimento** (Google Consent Mode v2): o `<head>` define tudo como negado (`SCRIPT_CONSENTIMENTO_PADRAO`) e `aplicarConsentimento` (`utils/medicao.ts`) baixa só o que foi aceito. O aviso (`AvisoCookies`) tem "Análise" e "Anúncios", nasce desligado e volta pelo "Preferências de cookies" do rodapé; a escolha vale 6 meses (`utils/consentimento.ts`, suba `VERSAO_CONSENTIMENTO` ao mudar as ferramentas).
- UTMs, cupom e identificadores de clique (`gclid`, `gbraid`, `wbraid`, `fbclid`) da visita ficam no `sessionStorage` (`utils/origem.ts`). No cadastro vão as UTMs sempre e a `atribuicao` (cliques, `_fbp`/`_fbc` e o `evento_id`) só com o consentimento de anúncios.
- As conversões (cadastro, assinatura) são enviadas pelo backend (`modulos/conversoes/`), só para quem aceitou anúncios. O Pixel do navegador manda o mesmo `evento_id`, para a Meta deduplicar.
