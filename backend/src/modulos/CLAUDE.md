# Módulos (rotas, controllers e utils)

Cada módulo é um diretório em `src/modulos/<modulo>/` com as rotas, os handlers, a lógica e os testes daquele domínio. O exemplo vivo mais simples é `saude/`; o CRUD completo é `planos/`; envio de arquivo é `empresas/` (`dados-empresa.*` e `logo.util.ts`).

```
modulos/orcamentos/
├── orcamentos.routes.ts        # registro das rotas do módulo (e hooks de autenticação)
├── orcamento.controller.ts     # só handlers: valida, chama o util, responde
├── orcamento.util.ts           # regra, cálculos, consultas e montagem de dados da entidade
├── orcamento-versao.util.ts    # um util por entidade quando o módulo tem várias
├── orcamentos.jobs.ts          # processadores de job do módulo (ver filas/CLAUDE.md)
├── orcamentos.schemas.ts       # schemas Zod só do backend (params, query); os de formulário ficam no @fechadin/shared
└── orcamento.util.test.ts
```

## Camadas

Não existe camada de Service nem Repository (mesmo desenho da efct-nexus). São três papéis:

| Arquivo           | Papel                                                                                                                                                        | Não faz                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `*.routes.ts`     | Registra caminho + verbo + handler e os hooks (`preHandler`) de autenticação/funcionalidade                                                                  | Lógica                                           |
| `*.controller.ts` | **Só handlers** (um por rota): valida a entrada, pega o usuário/empresa da sessão, abre a transação, chama o util, enfileira jobs depois do commit, responde | Funções auxiliares, consultas montadas, cálculos |
| `*.util.ts`       | Tudo o que não é handler: consultas Drizzle, cálculos (funções puras), montagem de dados, bloqueios, chamadas às integrações (pelas interfaces)              | Ler `request`/`reply`                            |

**Nada de função auxiliar no controller.** Toda função que não atende uma rota vai para o `<entidade>.util.ts` (ou para `src/utils/` quando é transversal) e é chamada de lá.

```ts
// orcamento.controller.ts - CORRETO: o controller só orquestra
import type { FastifyReply, FastifyRequest } from "fastify";

import { esquemaEdicaoOrcamento } from "@fechadin/shared";

import { db } from "../../db/conexao";
import { validarRequest } from "../../utils/validacao";
import * as OrcamentoUtil from "./orcamento.util";
import { esquemaParametrosOrcamento } from "./orcamentos.schemas";

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const dados = validarRequest(esquemaEdicaoOrcamento, request.body);
    const { empresa_id } = request.usuario;

    const orcamento = await db.transaction((transacao) =>
        OrcamentoUtil.editar(transacao, empresa_id, orcamento_id, dados),
    );

    return reply.send(orcamento);
};

// ERRADO - função auxiliar no controller
const montarItens = (dados: DadosOrcamento) => {
    /* ... */
};
```

## Nomes dos Handlers

Mesmos nomes da efct para o CRUD; ações fora do CRUD em pt-BR, verbo no infinitivo:

| Handler      | Rota                                    | Uso                                                                       |
| ------------ | --------------------------------------- | ------------------------------------------------------------------------- |
| `list`       | `POST /<recurso>/list`                  | Listagem paginada (filtros e paginação no body)                           |
| `get`        | `GET /<recurso>/:<entidade>_id`         | Um registro                                                               |
| `store`      | `POST /<recurso>`                       | Criação                                                                   |
| `update`     | `PATCH /<recurso>/:<entidade>_id`       | Edição                                                                    |
| `destroy`    | `DELETE /<recurso>/:<entidade>_id`      | Exclusão                                                                  |
| ação nomeada | `POST /<recurso>/:<entidade>_id/<acao>` | `aprovar`, `gerarPdf`, `reenviar` → `/orcamentos/:orcamento_id/gerar-pdf` |

## Rotas

Prefixo por superfície, cada uma com a sua autenticação:

| Prefixo       | Superfície                                                             | Autenticação                                                                                   |
| ------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `/web/*`      | Plataforma do tenant (`app.fechadin.com.br`)                           | Cookie de sessão do usuário (`preHandler: autenticarUsuario`)                                  |
| `/admin/*`    | Painel administrativo                                                  | Cookie próprio do admin + 2FA (`preHandler: autenticarAdmin`), permissões por perfil de acesso |
| `/publico/*`  | Link público do orçamento (`/publico/orcamentos/:token`)               | Nenhuma: acesso pelo token aleatório da versão                                                 |
| `/webhooks/*` | WhatsApp (`/webhooks/whatsapp`) e Asaas (`/webhooks/pagamentos/asaas`) | Assinatura/token do provedor, validada antes de qualquer coisa                                 |
| `/health`     | Monitor de uptime                                                      | Nenhuma                                                                                        |

- URLs em pt-BR, `kebab-case`, recurso no plural; parâmetros em `snake_case` com o mesmo nome usado no handler (`/:orcamento_id` ↔ `const { orcamento_id } = ...`).
- Verbos: `GET` leitura, `POST` criação/ações/listagem, `PATCH` edição, `DELETE` exclusão. **Sem `PUT`.**
- Rotas públicas de auth (`/web/login`, `/web/cadastro`, `/web/redefinir-senha`) ficam fora do hook de autenticação; o restante do prefixo passa por ele.
- Cada módulo exporta uma função `rotas<Modulo>`. As do admin são registradas em `rotasProtegidas` de `modulos/admin.routes.ts`, que já aplica CORS, checagem de origem e `autenticarAdmin`; cada rota do admin declara a sua permissão com o preHandler `exigirPermissao(PermissaoAdmin.X)`. Exceção: o Bull Board (`sistema/bull-board.routes.ts`) é registrado direto no `app.ts`, porque as telas dele escrevem a partir do endereço da própria API; ele aplica a sessão, a permissão, a checagem de mesma origem e a auditoria nos próprios hooks. As da plataforma ficam em `web.routes.ts`: cadastro e opções aceitam a origem da landing; o resto aceita só a `APP_URL`, e o que exige sessão usa `autenticarUsuario`.
- As públicas ficam em `publico.routes.ts`, que aplica CORS só da `APP_URL`, checagem de origem na escrita, limite por IP, `no-store` e `noindex`. O token vai na URL, então esse prefixo só registra no log de `warn` para cima.
- Toda escrita do admin chama `AuditoriaUtil.registrar(transacao, ...)` na mesma transação.
- **Entrar como cliente (`suporte/`):** `POST /admin/empresas/:empresa_id/entrar-como-cliente` audita e devolve o endereço com um convite de uso único (2 min, Redis); `POST /web/suporte/entrar` troca o convite por uma sessão do dono de uma hora, ligada ao administrador (`usuario.suporte`), que cai se ele perder a permissão. Só para ver: `autenticarUsuario` recusa com 403 tudo o que não é leitura (`ehLeitura`: `GET`, `/list` ou rota com `config: { leitura: true }`; marque assim o `POST` novo que só consulta). Podendo alterar: cada escrita concluída vira `alterar_como_cliente` na auditoria.
- **Blog (`blog/`):** o admin edita `conteudo`; só publicar copia para `conteudo_publicado`, que é o que `GET /site/blog/posts` (`site.routes.ts`, público) entrega ao build da landing. Publicar, arquivar e desarquivar pedem o deploy depois do commit (`publicacao.util.ts`). As sugestões da IA só mudam um post quando alguém aceita (`sugestao.util.ts`).
- **Atendimentos (`atendimentos/`):** `atendimento.util.ts` atende a plataforma (sempre com `empresa_id`), `atendimento-admin.util.ts` o admin, e `atendimento-mensagem.util.ts` a conversa dos dois lados. As imagens chegam como data URL no JSON (`bodyLimit` próprio nas duas rotas), são regravadas em JPEG antes da transação e apagadas se ela falhar. O nome de quem respondeu só sai no admin.
- **Código de verificação (`codigo-verificacao/`):** quem envia código chama `CodigoVerificacaoUtil.reservarEnvio` antes de `emitir`. A reserva por destino e finalidade fica no Redis (`SET NX`, 2 min) e a recusa é um 429 com `aguardar_segundos`.
- Rate limit por IP e por empresa no login, no cadastro e nas rotas públicas.

## Conversa do WhatsApp (`conversas/` e `midias/`)

```
webhook → recebimento.util (grava) → midia.extrair + conversa.processar → orcamento.montar → whatsapp.enviar
```

- `conversas` tem uma linha por empresa, com a `etapa`, os `rascunhos` em montagem (até 5, cada um com o `orcamento_id` que altera, ou `null` quando é novo) e os `orcamento_ids` gerados por último. `montagem.util.ts` decide a resposta e grava tudo (conversa, resposta, mensagens respondidas) numa transação; os jobs só enfileiram.
- `rascunho.util.ts` (um orçamento) e `rascunho-conversa.util.ts` (a lista) são puros: convertem o que a IA devolveu, aplicam as operações de edição e cópia, calculam e dizem o que falta. Os textos ficam em `conversa-texto.util.ts` e os comandos ("pronto", "sim", "cancelar") em `comando.util.ts`, que aceita o sim e o não de vários jeitos ("quero", "pode gerar, por favor"). Nenhum texto pede para responder com um número.
- A edição recebe os rascunhos, os últimos gerados e as últimas 12 mensagens do dia, dos dois lados (`ConversaUtil.listarAnteriores`); a extração só recebe essas mensagens quando responde a uma pergunta.
- `recado` e `pergunta` são os únicos textos da IA que a pessoa lê. Passam por `ConversaTextoUtil.prepararFala`, que descarta o que traz link; itens, valores e totais vêm sempre do código. Com `pergunta`, a etapa é `aguardando_resposta`: "1" e "sim" vão para a IA em vez de confirmar. `recado` que termina em "?" vale como `pergunta`. Quando nada mudou, a resposta não repete o resumo.
- Com vários em montagem, "sim" gera todos; "só o 2" (`ComandoUtil.identificarEscolha`) gera um.
- Gerar vários é tudo ou nada: uma transação só, com a cota conferida antes (`FuncionalidadeUtil.garantirCotaPara`).
- Erro que a pessoa resolve é `ErroApi` e vira resposta; qualquer outro manda o aviso de falha e deixa as mensagens pendentes para o próximo "pronto".
- **Número sem conta** não grava nada em `conversas`: `cadastro.continuar` (`cadastro/cadastro-whatsapp.util.ts`) pergunta uma coisa por vez, com o andamento cifrado no Redis. O texto com a senha provisória sai cifrado no job e nunca vai para `mensagens`.
- **Configuração inicial:** `conversas.configuracao` guarda a pergunta em aberto. `configuracao-resposta.util.ts` é puro e devolve `null` no que parece outro assunto, que segue para o orçamento; `configuracao-conversa.util.ts` grava com as mesmas funções do assistente da plataforma. Não usa IA.
- `usuarios.senha_provisoria`: `autenticarUsuario` recusa com 403 toda escrita até a troca, menos na rota com `config: { aceita_senha_provisoria: true }`.
- **Catálogo** (`catalogo/`, só com `ChaveFuncionalidade.CATALOGO_IA`): `PrecoRascunhoUtil.preencherPrecos` completa o preço que falta e grava a `origem_preco` no item; sem o recurso, ou com erro, devolve os rascunhos como vieram. Depois do PDF, a oferta fica em `conversas.pendencia_catalogo` com a etapa `aguardando_catalogo`, e `catalogo-conversa.util.ts` lê a resposta (`resposta_catalogo`). Tudo o que grava no catálogo passa por `CatalogoItemUtil`, que descarta o embedding quando o nome ou a descrição mudam.
- **Importação do catálogo:** `ler-tabela` recebe o arquivo como corpo (`application/octet-stream`), descobre o tipo pelos bytes e não grava nada. `planilha.util.ts` lê XLSX e CSV sem biblioteca; `leitura-tabela.util.ts` chama a IA e converte; `importacao.util.ts` compara e grava. Roda na API, cuja imagem não tem Poppler: ler PDF ali exigiria passar para o worker.
- **Modelo do PDF:** a extração e a edição devolvem `modelo` (mudanças e resposta à proposta). `modelo-conversa.util.ts` é puro e converte o texto da IA; `montagem.util.ts` guarda a proposta em `conversas.pendencia_modelo` com a etapa `aguardando_modelo`, em que "sim" e "não" valem para ela (a oferta de refazer o último PDF fica de pé até ser aceita, recusada ou dar lugar a outro pedido; a IA a vê em `oferta_refazer`); `modelo-pendencia.util.ts` salva com as mesmas funções da plataforma e conta o limite do dia no Redis. Todo desfecho que não traz `pendencia_modelo` a apaga.
- Imagem recebida com transparência tem duas cópias: o JPEG de `midias.chave` e o PNG de `midias.chave_transparente`, usado no logo.
- Formato novo de arquivo entra em `midias/documento.util.ts`. Os leitores usam `pdftotext`, `pdftoppm`, `pdfimages`, `ffmpeg` e `ffprobe`, que precisam estar no PATH do worker.

## Validação

- Sempre `validarRequest(esquema, entrada)` de `utils/validacao.ts`, para `body`, `params` e `query`. Ele lança `ErroApi` 422 com o envelope `{ errors: [...] }` - não verifique `success` à mão.
- **Schemas de formulário/payload vêm do `@fechadin/shared`** (os mesmos do React Hook Form). Schemas só de backend (params, query, webhooks) ficam em `<modulo>.schemas.ts`.
- Mensagens em pt-BR: o locale do Zod já é `pt`; passe mensagem própria quando o texto da tela for outro (`z.string().min(1, "Informe o nome do cliente.")`).
- Valores monetários entram como inteiros em centavos (`z.number().int().nonnegative()`); a máscara é coisa do front.

## Respostas e Status HTTP

| Situação                                      | Status | Corpo                                                                       |
| --------------------------------------------- | ------ | --------------------------------------------------------------------------- |
| Sucesso com dado                              | 200    | O recurso (ou `{ data, total, page, rows }` na listagem)                    |
| Sucesso sem dado                              | 204    | Vazio                                                                       |
| Validação                                     | 422    | `{ errors: ["..."] }`                                                       |
| Não autenticado                               | 401    | `{ errors: ["..."] }`                                                       |
| Sem permissão ou funcionalidade fora do plano | 403    | `{ errors: ["..."] }` + `funcionalidade` quando for bloqueio de plano       |
| Registro inexistente ou de outra empresa      | 404    | `{ errors: ["..."] }` (nunca revele que o registro existe em outra empresa) |
| Bloqueio de regra (ex.: excluir algo em uso)  | 422    | `{ errors: ["motivo"] }`                                                    |
| Cota esgotada / rate limit                    | 429    | `{ errors: ["..."] }`                                                       |
| Erro inesperado                               | 500    | Mensagem genérica; o detalhe vai só para o log e o Sentry                   |

Lance `new ErroApi(status, mensagem)` de qualquer camada; o error handler monta a resposta.

## Isolamento por Empresa

- `empresa_id` vem **sempre** de `request.usuario` (sessão), nunca do body, da query ou da URL.
- Toda consulta de dado de cliente no util recebe `empresaId` e filtra por ele - inclusive buscas por id (`where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))`).
- Registro de outra empresa = 404.
- Todo módulo tem teste provando que a empresa A não lê nem altera dado da empresa B.

## Funcionalidades do Plano

Acesso a funcionalidade e limite de uso passam por `FuncionalidadeUtil` (`planos/funcionalidade.util.ts`), nunca por `if` no nome do plano:

```ts
const semMarcaDagua = await FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.SEM_MARCA_DAGUA);
const restantes = await FuncionalidadeUtil.restante(db, empresaId, LimiteFuncionalidade.ORCAMENTOS_POR_MES); // null = sem limite
await FuncionalidadeUtil.garantirCota(transacao, empresaId); // 429 quando a cota acabou
```

As chaves ficam em `@fechadin/shared`. Na rota, quando o bloqueio vale para o módulo inteiro, use o `preHandler` `exigirFuncionalidade(chave)`, depois de `autenticarUsuario`; a resposta é 403 com a `funcionalidade`.

Quem cria orçamento chama `FuncionalidadeUtil.consumirCota` (confere e gasta o extra); quem só altera chama `garantirGeracao`, que lança 403 com a assinatura parada.

`FuncionalidadeUtil.buscarCondicoes` já soma ao plano o que foi mudado só para a empresa (`empresa-funcionalidade.util.ts`); não leia as condições direto da versão do plano.

## Acessos do Admin (`acessos/`)

- O catálogo de permissões é fixo, no `@fechadin/shared` (`PERMISSOES_ADMIN`, com rótulo, tipo e a permissão que cada uma requer). Permissão nova entra lá e na rota; o perfil de acesso total a recebe sozinho.
- O acesso é o perfil com as `sobreposicoes` da conta por cima (`PerfilAcessoUtil.calcularPermissoes`). Ninguém dá mais acesso do que tem (`garantirAlcance`), muda o próprio nem tira a última conta com acesso total.
- Trocar a senha ou o 2FA grava `sessoes_validas_desde`, que derruba as sessões abertas e os navegadores confiáveis (`navegador-confiavel.util.ts`) de antes.

## Assinaturas (`assinaturas/`)

| Arquivo                       | Faz                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `assinatura.util.ts`          | Trava e grava a assinatura; prazos, versões de plano e passagem para o gratuito          |
| `renovacao.util.ts`           | Cobrança recorrente no provedor: iniciar, ajustar e encerrar                             |
| `contratacao.util.ts`         | Contratar, cancelar, reativar e comprar pacote extra                                     |
| `pagamento-fatura.util.ts`    | Pix e cartão na plataforma: paga a fatura, salva, troca e remove o cartão                |
| `troca-plano.util.ts`         | Cálculo da diferença (puro), simulação e troca                                           |
| `pagamento.util.ts`           | Efeito de cada aviso do provedor: libera o período, troca o plano, soma a cota, estorna  |
| `gestao-assinatura.util.ts`   | Ações do suporte: preço personalizado, cortesia, troca de plano, cota e bloqueio         |
| `atraso.util.ts`              | Job de hora em hora: mudança marcada, atraso, bloqueio e faturas vencidas                |
| `consulta-assinatura.util.ts` | O que a tela mostra                                                                      |
| `assinatura-sql.util.ts`      | Expressões SQL da mensalidade e do fim do acesso, para listar, filtrar e somar no banco  |
| `assinatura-evento.util.ts`   | Grava em `assinatura_eventos` o fim do teste, o cancelamento e a reativação              |
| `cupom-assinatura.util.ts`    | Cupom na assinatura: valida, aplica, calcula o desconto e conta as faturas pagas com ele |

- As listas do admin com todas as empresas (`POST /admin/assinaturas/list` e `/admin/faturas/list`) ficam no módulo `cobranca/`; as ações numa assinatura ou fatura ficam em `/admin/empresas/:empresa_id/...`.
- Os campos da assinatura são reescritos a cada mudança (o fim do cancelamento volta ao gratuito e limpa tudo). O que o painel do admin conta depois (conversão do teste, cancelamentos) é gravado em `assinatura_eventos` no momento da transição, pelo `AssinaturaEventoUtil`.
- Mudança que altera os números do painel do admin (cadastro, assinatura, orçamento gerado) emite `painel.atualizado` depois do commit.
- Ação do suporte passa por `GestaoEmpresaUtil.executar` (`empresas/`), que audita na mesma transação e avisa a plataforma.
- Valor de cada fatura recorrente: `RenovacaoUtil.montarCobranca`, que aplica o cupom da assinatura sobre o preço da empresa. Cada fatura grava em `desconto_centavos` o que o cupom tirou; a última fatura paga com desconto tira o cupom e devolve a recorrência ao preço cheio (`PagamentoUtil`). O CRUD do admin fica no módulo `cupons/`.
- Preço cobrado da empresa: `AssinaturaUtil.buscarVersaoDaEmpresa`, que aplica o personalizado. Ao mudar a versão em vigor, use `montarVersaoEmVigor`, que tira o personalizado quando o plano muda.
- O prazo do acesso é `cortesia_termina_em` na cortesia, `periodo_termina_em` ou, sem pagamento, `teste_termina_em`. Não compare datas fora de `obterFimAcesso`, `temAcessoVigente` e `temPeriodoPago`.
- Toda mudança começa por `AssinaturaUtil.travar` e chama o provedor dentro da transação: com ele fora do ar, nada é gravado.
- Cobrar no cartão não se desfaz: `PagamentoFaturaUtil.pagar` cobra numa transação e aplica o efeito em outra. Se a segunda falhar, a tela mostra o pagamento feito e o webhook aplica o resto.
- O endereço de quem paga fica em `assinaturas.endereco_cobranca` e no provedor, gravado por `ContratacaoUtil.contratar`; o de `empresas` só é sugerido na tela, porque sai nos orçamentos.
- O cartão salvo (`provedor_cartao_token`, cifrado) segue na recorrência refeita por `RenovacaoUtil.iniciar`; para esquecê-lo, use `AssinaturaUtil.SEM_CARTAO`.
- O aviso descartado (token errado, sem o conteúdo, ou tipo não tratado) vai para `gateway_logs`. `AssinaturaUtil.travar` põe a empresa no contexto de execução, de onde o registro das chamadas a lê.
- O webhook grava o aviso em `eventos_webhook` e enfileira sempre, até o repetido; `PagamentoUtil.registrar` aceita só os avanços de `PROXIMOS_STATUS`, então repetição e ordem trocada não têm efeito.

## Transações

- Escrita em mais de uma tabela = `db.transaction(async (transacao) => ...)`; o util recebe a `transacao` como primeiro parâmetro.
- **Jobs e eventos de tempo real só depois do commit** (fora do callback da transação).
- Upload para o S3 antes do commit precisa de limpeza na falha: apague o objeto novo no `catch`; apague o antigo só depois do commit.
