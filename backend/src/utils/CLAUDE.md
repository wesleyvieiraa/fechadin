# Utils (helpers transversais)

Helpers usados por mais de um módulo. Lógica de uma entidade só fica no `<entidade>.util.ts` do módulo; aqui entra o que é genérico. Antes de escrever um helper novo, procure aqui.

## Disponíveis

| Arquivo                | Função                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `erros.ts`             | `ErroApi(status, mensagens)` - erro com status HTTP; `tratarErro` - error handler do Fastify que monta o envelope `{ errors: [...] }` (500 com mensagem genérica e log do erro)                                                                                                                               |
| `validacao.ts`         | `validarRequest(esquema, entrada)` - valida com Zod (locale pt) e lança `ErroApi` 422 com uma mensagem por problema                                                                                                                                                                                           |
| `seguranca.ts`         | `gerarToken` (32 bytes em base64url), `gerarHashSha256`, `gerarHmac` (para códigos curtos), `gerarHashSenha`/`conferirSenha` (Argon2id), `cifrar`/`decifrar` (AES-256-GCM com a `ENCRYPTION_KEY`)                                                                                                             |
| `zip.ts`               | `gerarZip(arquivos)` - ZIP em pedaços, com um arquivo por vez na memória                                                                                                                                                                                                                                      |
| `requisicao.ts`        | `obterIp(request)`, `exigirOrigem(urlFront)` (CSRF), `limitarTentativas(chave, maximo, janelaSegundos)` / `limparTentativas(chave)` (429, contagem no Redis)                                                                                                                                                  |
| `autenticacao.ts`      | `autenticarAdmin` (preenche `request.administrador`), `exigirPapel(...papeis)` e `autenticarUsuario` (sessão da plataforma, preenche `request.usuario`)                                                                                                                                                       |
| `paginacao.ts`         | `paginar(consulta.$dynamic(), { page, rows })` → `{ data, total, page, rows }`; `contemTexto(coluna, busca)` - busca sem acento nem maiúsculas. Ordenação só por mapa de colunas permitidas, como em `plano.util.ts`                                                                                          |
| `baixar-pagina.ts`     | `baixarPagina(url)` - baixa um endereço enviado por terceiros, com proteção contra SSRF                                                                                                                                                                                                                       |
| `contexto-execucao.ts` | `executarComContexto(contexto, funcao)`, `buscarContexto()`, `complementarContexto(campos)` - ids da requisição ou do job (AsyncLocalStorage) lidos pelo logger e pelo Sentry. A API abre o contexto no `onRequest`, a autenticação acrescenta o `empresa_id` e o worker abre um por job                      |
| `processos.ts`         | `executarPrograma(programa, argumentos)` sem shell e com tempo limite; `comArquivoTemporario(conteudo, usar)`                                                                                                                                                                                                 |
| `testes/`              | Preparo do banco de teste, `limparDados()` e `criarSessaoAdmin(papel)` (cabeçalhos de um admin logado), `cadastrar-empresa.ts` (empresa pronta com sessão) e `processar-fila-saida.ts` (roda os jobs de `saida` no teste), `processar-conversa.ts` (roda as filas da conversa até esvaziarem), só para testes |

## A criar com os primeiros módulos

Mantenha estes nomes quando forem criados, para o padrão ficar previsível:

| Helper        | Função                                                                            |
| ------------- | --------------------------------------------------------------------------------- |
| `dinheiro.ts` | Operações em centavos do backend (rateio, percentual com arredondamento definido) |
| `mascaras.ts` | Mascaramento de telefone e e-mail para log                                        |

## Regras

- Funções puras sempre que possível (entrada → saída), com teste ao lado (`*.test.ts`).
- Funções exportadas como `const nome = (...) => {}`; importadas por nome (`import { validarRequest } from "../../utils/validacao";`).
- Constante usada em mais de um lugar do backend fica no módulo que a define e é exportada; se também for usada no front, vai para o `@fechadin/shared`. Valores de domínio fechado (status, tipos) são enums no `@fechadin/shared`, não constantes soltas.
