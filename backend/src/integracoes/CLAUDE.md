# Integrações Externas

Toda chamada a serviço externo passa por uma interface própria; a regra de negócio nunca importa SDK de terceiro. Trocar de provedor = escrever um novo adapter.

```
integracoes/
├── whatsapp/        # CanalMensagem: API oficial da Meta, Evolution Go e simulado
├── ia/              # IaUtil.executar(tarefa, entrada): cadeia de modelos, fallback, registro em ia_usos
├── cambio/          # ProvedorCambio: PTAX do dólar (Banco Central)
├── cep/             # ProvedorCep: endereço pelo CEP (ViaCEP)
├── pagamentos/      # ProvedorPagamento, ProvedorSubconta + adapters do Asaas
├── armazenamento/   # ArmazenamentoUtil: S3 (upload, URL pré-assinada, exclusão)
├── pdf/             # ProvedorPdf: HTML em PDF pelo Chromium (Playwright)
├── email/           # ProvedorEmail: SMTP (Mailtrap no local, Amazon SES em produção)
├── publicacao-site/ # ProvedorPublicacaoSite: workflow da landing no GitHub Actions
├── search-console/  # ProvedorBusca: acessos e buscas do Google, com conta de serviço
├── anuncios/        # CanalConversao: Meta Conversions API e conversões offline do Google Ads
└── monitoramento/   # MonitoramentoUtil: Sentry da api e do worker
```

Cada pasta tem a interface (`<nome>.ts`), o adapter real (`<provedor>.adapter.ts`) e uma implementação falsa para testes (`<nome>.falso.ts`). A escolha do adapter é feita num único ponto (fábrica da pasta), lida a partir de `config/env.ts`.

## Regras Gerais

- **Valores em centavos** na interface; o adapter converte para o formato do provedor.
- **Nomes neutros no banco:** `provedor` + `provedor_*_id`, nunca coluna com nome de gateway.
- **Webhooks** (`/webhooks/whatsapp`, `/webhooks/pagamentos/asaas`, `/webhooks/pagamentos/subcontas/:conta_id`): validam assinatura/token **antes** de qualquer coisa, gravam o payload bruto, deduplicam pelo ID do evento/mensagem (`unique` no banco), enfileiram e respondem 200 em menos de 1 s. A regra só consome eventos já normalizados.
- **Timeouts e retentativa** ficam no adapter (ou no `IaUtil`), nunca espalhados pela regra.
- **Sem dados pessoais desnecessários** enviados para fora (IA recebe só o necessário para montar o orçamento; nada de documentos do tenant ou dados de pagamento).
- **Segurança em links (SSRF):** quem baixa URL enviada pelo usuário bloqueia IPs privados e de metadata, segue no máximo 3 redirecionamentos, timeout de 10 s e limite de 20 MB. Use `baixarPagina` de `utils/baixar-pagina.ts`.

## WhatsApp (`CanalMensagem`)

Três adapters atrás da mesma interface, escolhidos por `WHATSAPP_PROVEDOR` em `whatsapp.fabrica.ts`. Trocar de canal é trocar a variável e reiniciar a API e o worker.

| Provedor    | Arquivo                | Uso                                                                                         |
| ----------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| `meta`      | `meta.adapter.ts`      | WhatsApp Cloud API oficial, o canal definitivo                                              |
| `evolution` | `evolution.adapter.ts` | Evolution Go, só para validar o produto antes da API oficial (preparo em `infra/CLAUDE.md`) |
| `simulado`  | `whatsapp.falso.ts`    | Grava em `whatsapp-simulado.log`; nos testes, em memória. Recusado em produção              |

- **Envio:** `enviarTexto`, `enviarDocumento`, `enviarTemplate` e `baixarMidia`. Falha vira `ErroCanal`; com `definitivo`, o job não tenta de novo. Só o status entra na mensagem de erro.
- **Webhook:** `webhook.conferir` roda antes de qualquer leitura (Meta: `X-Hub-Signature-256` sobre o corpo bruto; Evolution: `instanceToken` do corpo) e `webhook.interpretar` devolve `MensagemRecebida[]`, o único formato que os módulos conhecem. `webhook.confirmar` responde à ativação da Meta.
- **Número:** o adapter entrega o `wa_id` já com o nono dígito (`normalizarWaId`), igual ao que o cadastro grava. No envio pelo Evolution, `formatJid: false` impede que ele tire esse dígito.
- **Mídia:** a Meta manda um id, baixado pelo worker; o Evolution manda o arquivo em base64 no próprio aviso (`WEBHOOK_FILES`).
- **Templates** (fora da janela de 24 h) precisam de aprovação na Meta: os de `TemplateWhatsapp`, com o texto em `whatsapp.textos.ts`. O Evolution manda esse texto como mensagem comum. Fora o de autenticação, o texto não pode começar nem terminar em variável. Categorias, exemplos e cadastro em `docs/whatsapp-api-oficial.md`.

Para simular uma mensagem com o canal `simulado` e a API e o worker rodando:

```bash
curl -X POST localhost:3333/webhooks/whatsapp -H "content-type: application/json" -d '{"message_id":"1","wa_id":"5542999991234","texto":"Pintura de 35 m² a 28,90 para a Ana"}'
```

## IA (`IaUtil`)

`IaUtil.executar(tarefa, { texto, imagens }, { empresa_id, orcamento_id })` e `IaUtil.transcrever(audio, segundos, contexto)`, junto com `IaUtil.gerarEmbeddings(textos, contexto)`, são os únicos caminhos para a IA:

1. A configuração da tarefa (`ia_tarefas`, `ia_modelos`, `ia_prompts`) vem do banco, com cache de 60 s no Redis (`ia-configuracao.util.ts`). O `db:seed` cria a inicial.
2. A cadeia de modelos é percorrida em ordem: falha temporária (429, 5xx, demora) repete após 1 s e 4 s; saída fora do schema repete uma vez com o erro; 400 para na hora; chave recusada, conta sem créditos (`sem_credito`) ou modelo inexistente passa para o próximo. Provedor sem chave é pulado.
3. Provedor com 5 falhas temporárias em 2 min fica 5 min pausado, em todos os processos (`ia-disjuntor.util.ts`).
4. **Cada tentativa** vira uma linha em `ia_usos` (tokens, cache, segundos de áudio, preços do momento, custo em US$ e em R$ com a PTAX e o fator), inclusive as que falharam (`ia-uso.util.ts`).

- **Tarefa nova:** enum `TarefaIa` (com migration), schema da saída em `ia.tarefas.ts`, instruções em `ia.prompts.ts` e modelos em `db/seeds/ia.seed.ts`.
- **Mudou o prompt:** aumente a `versao` em `ia.prompts.ts` e crie uma migration que insere o texto em `ia_prompts` e atualiza `ia_tarefas.prompt_versao`, no formato da `0024` (`ia.prompts.test.ts` falha sem ela). O deploy só roda migrations; o `db:seed` é da primeira instalação. Trocar a cadeia de modelos de um banco existente também é migration, ou edição no admin.
- **Schema da saída:** todo campo é obrigatório (use `.nullable()`, nunca `.optional()`), variantes com `z.union` e nada de limite numérico: a OpenAI recusa o resto. Confira os valores no código. A Anthropic aceita até 16 campos anuláveis ou com união por schema: `esquema-anthropic.util.ts` manda os textos anuláveis como `""` e devolve `null` (menos `unidade` e `observacoes`, em que `""` apaga o valor), e o teste dele falha quando uma tarefa passa do limite. Ela também recusa com 400 ("compiled grammar is too large") o schema grande demais, o que só a API mostra: ao acrescentar campo ou operação, rode `pnpm evals` com o modelo da Anthropic, e prefira juntar variantes parecidas num formato só, como `adicionar_item` e `alterar_item`. O adapter já junta num objeto só as variantes separadas por `tipo` (`juntarFormas`); a validação com o Zod descarta os campos que não são da escolhida.
- O adapter (`ai-sdk.adapter.ts`) usa o Vercel AI SDK para os dois provedores e traduz qualquer falha para `ErroIa`. As instruções vão primeiro e iguais em toda chamada, para o cache de prompt.
- A IA **nunca** calcula totais nem inventa preço: ela devolve valores em reais como foram ditos e `null` no que falta.
- Conteúdo de terceiros vai entre marcas (`<mensagens>`, `<arquivo>`) e passa por `proteger`.
- Nos testes, `ia.falso.ts`: empilhe as respostas em `respostasIa` e rode `semearIa()`.
- O admin edita modelos, cadeias, prompts e o fator de câmbio (`modulos/ia/`, rotas `/admin/ia/*`); salvar limpa o cache (`IaConfiguracaoUtil.limparCache`). Prompt criado no admin ocupa a próxima versão: ao mudar `ia.prompts.ts`, use uma versão maior que a última do banco (o `db:seed` avisa quando colide).
- **Evals:** `pnpm eval` roda os casos de `backend/evals/casos` por versão de prompt e modelo, por `IaUtil.executar` com `ExecucaoAvulsa` (configuração fixa, sem fallback, sem disjuntor e sem gravar em `ia_usos`). Ver `backend/evals/CLAUDE.md`. Rode antes de publicar prompt novo ou trocar modelo.

## Pagamentos (`ProvedorPagamento`)

`salvarCliente`, `criarAssinatura`, `atualizarAssinatura` e `cancelarAssinatura` (devolvem ou encerram também as cobranças em aberto), `tokenizarCartao`, `definirCartaoAssinatura`, `removerCartaoAssinatura`, `criarCobranca`, `pagarComCartao`, `buscarPix`, `cancelarCobranca` e `webhook` (`conferir` o token e `interpretar` o aviso, que devolve `EventoPagamento` ou `null`). `referencia` é sempre o `empresa_id`. `pagamentos.fabrica.ts` escolhe o adapter por `PAGAMENTO_GATEWAY`; o `simulado` (`pagamentos.falso.ts`) serve aos testes. Falha do provedor vira `ErroPagamento` (502), com o detalhe só no log. Localhost usa o sandbox do Asaas com chave separada. O banco do sistema decide o que a empresa pode fazer; o Asaas só cobra.

- **Cartão:** o número só existe na requisição que o troca por um token. Não o ponha em log, fila, rascunho nem mensagem de erro. Cartão recusado é `ErroCartao` (422); o Asaas responde o mesmo 400 para cartão negado e cobrança já paga, então `pagarComCartao` confere o estado da cobrança antes de dizer que recusou.
- O Asaas só aceita o cartão em assinatura que já é do tipo `CREDIT_CARD`: `definirCartaoAssinatura` muda o tipo antes e volta atrás se o cartão falhar.
- **Registro:** toda chamada do adapter passa por `RegistroGatewayUtil.registrar`, que grava em `gateway_logs` em conexão própria, sem esperar e sem lançar erro. `ocultarDados` só deixa passar os campos de `CAMPOS_VISIVEIS`: campo novo do provedor sai como `[oculto]` até entrar na lista. Nunca libere dado de cartão, token ou dado pessoal.
- **Pix:** o QR Code só sai com uma chave Pix cadastrada na conta do Asaas, no sandbox também; sem ela, a API responde 400. No sandbox, `POST /v3/sandbox/myAccount/approve` aprova a conta (condição para criar a chave em `POST /v3/pix/addressKeys`) e `POST /v3/sandbox/payment/:id/confirm` simula o pagamento.

## Armazenamento (`ArmazenamentoUtil`)

Bucket privado; tudo sob `tenants/{empresa_id}/...` (`midias/`, `orcamentos/{orcamento_id}/v{n}.pdf`, `logo/`). Acesso a arquivo sempre por URL pré-assinada de curta validade; upload grande vai direto do navegador para o S3 por URL pré-assinada. Em produção a credencial vem da IAM Role do EC2 (nenhuma chave no `.env`), que precisa de `s3:ListBucket` e `s3:PutObjectTagging` além de ler, gravar e apagar. A mídia recebida na conversa sobe com a tag `retencao=midia_bruta` (`ETIQUETAS_MIDIA_BRUTA`), que a regra de lifecycle do bucket usa para apagá-la em 30 dias: o filtro de prefixo do S3 não alcança `tenants/*/midias/`. Todo arquivo da empresa fica sob o prefixo dela: é por ele que a exportação e a exclusão da conta os encontram.

- O módulo chama `ArmazenamentoUtil` (`enviarLogo`, `enviarPdfOrcamento`, `enviarMidia`, `enviarImagemOrcamento`, `ler`, `remover`, `assinarUrl`), que monta a chave com o `empresa_id`; nunca monte a chave fora dele. No banco fica a chave, não a URL.
- Backups do banco ficam fora das empresas, em `backups/` (`enviarBackup`, `listarBackups`), prefixo que a regra de lifecycle apaga em 14 dias. Arquivo grande sai do disco em fluxo (`enviarArquivo` do provedor), sem carregar na memória.
- `ARMAZENAMENTO_PROVEDOR=local` grava em `backend/arquivos-locais/` e assina URLs da própria API (`/arquivos-locais/*`, rota que só existe em desenvolvimento). Nos testes vale o falso, em memória (`arquivosEnviados`).
- O logo passa pela API porque é recortado e convertido lá (`empresas/logo.util.ts`): o arquivo é o corpo da requisição, com o tipo da imagem.

## PDF (`ProvedorPdf`)

- `converter(html)` recebe uma página autocontida: JavaScript e rede ficam bloqueados, então logo, fotos e fontes entram como `data:`.
- Um navegador por processo, aberto na primeira conversão e fechado na saída do worker; um contexto por PDF.
- Usa o `playwright-core`, que não baixa navegador: vale o `CHROMIUM_CAMINHO` ou, sem ele, o Google Chrome instalado. Nos testes vale o falso (`paginasConvertidas`).

## Anúncios (`CanalConversao`)

- `anuncios.fabrica.ts` devolve a lista de canais (`meta-conversoes.adapter.ts`, `google-ads.adapter.ts`); nos testes, os falsos (`conversoesEnviadas`). Canal sem credencial (`configurado()`) é pulado, e o Google só aceita conversão com clique (`gclid`, `gbraid` ou `wbraid`).
- E-mail e telefone vão em SHA-256 (`hash.ts`); o token da Meta vai na URL, então nenhum erro do `fetch` sai do adapter.
- `ErroConversao` com `definitivo` (4xx, falha parcial do Google) só vai para o log; o resto faz o job `conversao.enviar` tentar de novo.
- Quem decide o que enviar é `modulos/conversoes/conversao.util.ts`: só empresas com linha em `empresa_atribuicoes` (consentimento de anúncios no cadastro), uma vez por evento e plataforma (`conversoes_anuncio`). A assinatura conta na primeira fatura de assinatura paga, com o valor dela.

## Blog (`publicacao-site/` e `search-console/`)

- `github.adapter.ts` dispara o `landing.yml` (`workflow_dispatch`) e consulta a execução; `google.adapter.ts` assina o JWT da conta de serviço e lê a Search Analytics API. Os dois usam `fetch`, sem SDK.
- Sem as variáveis, `configurado()` devolve `false`: o admin mostra que está desligado e os jobs não chamam nada.
- Token e chave privada nunca entram em mensagem de erro nem em log.

## Telegram (`ProvedorTelegram`)

- Bot que manda os alertas do admin. `telegram.fabrica.ts` usa o falso nos testes e o `telegram.adapter.ts` (Bot API por `fetch`) fora deles; sem `TELEGRAM_BOT_TOKEN` o adapter responde 422 "não configurado".
- O token vai na URL da Bot API: o adapter nunca repassa o erro do `fetch`, só `ErroTelegram` com mensagem própria.
- Conexão do administrador: `POST /admin/telegram/vincular` grava um código de uso único no Redis (15 minutos) e devolve o link `t.me/<bot>?start=<codigo>`; `POST /admin/telegram/confirmar` lê o `getUpdates`, grava `administradores.telegram_chat_id` de quem mandou `/start <codigo>` em conversa privada e confirma a leitura. Sem webhook.
- Alertas vão para quem tem `telegram_chat_id` e a permissão `alertas.receber`; falha de um não impede os outros.

## E-mail (`ProvedorEmail`)

- `email.fabrica.ts` usa o `smtp.adapter.ts` quando `SMTP_HOST`, `SMTP_USUARIO` e `SMTP_SENHA` estão preenchidos; senão, o falso. O SES também atende por SMTP, com usuário e senha próprios (a IAM Role não vale para SMTP).
- Em desenvolvimento, todo e-mail também fica em `backend/email-simulado.log`, com ou sem SMTP.
- Os textos ficam em `email.textos.ts`, uma função por e-mail (`EmailTextos.montarCodigoSenha(...)`), que devolve assunto, HTML, texto e imagens. E-mail novo = função nova ali; o job só busca os dados e envia.
- O visual sai de `montarCorpo` (`email.layout.ts`), com blocos opcionais: `codigo`, `detalhes`, `botao` e `observacao`. HTML de e-mail usa tabelas e estilo na própria tag, porque o Outlook ignora o resto; o `<style>` do topo só ajusta o celular.
- O logo vai embutido na mensagem (`cid:`), em PNG (`email.logo.ts`): SVG não aparece no Gmail nem no Outlook.

Envio pela fila `saida` (`email.enviar`), nunca dentro da requisição. Textos em pt-BR, com a marca FechaDin.

## Contas de recebimento (`ProvedorSubconta`)

`subcontas.fabrica.ts` escolhe o adapter pelo mesmo `PAGAMENTO_GATEWAY`; o `simulado` (`subcontas.falso.ts`) guarda tudo em memória. A chave da conta principal só abre subcontas e descobre a carteira da comissão; o resto usa a chave da própria empresa, cifrada em `contas_pagamento`.

- **A chave da subconta só vem na resposta da criação.** Perdida, não há como ler de novo pela API.
- **Só conta principal com CNPJ abre subcontas**, no sandbox também: com CPF, `POST /accounts` responde 403.
- **Permissões da chave:** `criarConta` manda `accessTokenConfig.permissions`; sem isso, a chave sai sem permissão de saque e `POST /transfers` responde 403. Chamada nova a outro recurso do Asaas precisa entrar em `PERMISSOES`, e as contas já abertas continuam com a lista antiga.
- **Período de avaliação do Asaas:** começa na primeira subconta de produção e vai até a homologação do BaaS, com até 10 subcontas, R$ 2.000,00 em cobranças por subconta e 60 dias. Passado o limite, `POST /accounts` responde 403 `baas_trial_limit_child_account_creation_reached`. No sandbox o período vem ligado e pode ser desligado na conta.
- **Pix da subconta:** precisa da conta aprovada e de uma chave Pix ativa. `bacenAccountOpeningPermission` em `IN_PROGRESS` não impede o Pix (confirmado pelo suporte do Asaas). O sandbox tem instabilidades em que o QR Code responde 400 `invalid_action`, como se faltasse a chave, e as transferências ficam horas em `PENDING`.
- **Transferência com `authorized: false`** espera a autorização do evento crítico na conta principal (Integrações → Segurança); a configuração vale para as subcontas.
- **Webhook por conta:** o endereço leva o id da conta e o token é derivado dele. Só é cadastrado com `API_URL` em HTTPS; no local, use "Conferir pagamento" ou "Já paguei", que consultam o provedor na hora.
- **Taxas:** `POST /payments/simulate` devolve a porcentagem e, conforme a forma, a parte fixa em `operationFee` ou só no `netValue`. No sandbox a resposta oscila de menos de 1 s a mais de 7 s, então a consulta começa quando o link é aberto (`CobrancaUtil.adiantarTarifas`) e fica 1 hora no cache.
- **Cartão parcelado** demora: o Asaas cria todas as parcelas na mesma chamada, e o sandbox passa de 15 s.
- **Recusa** (400) vira `ErroRecebimento`, com mensagem para a pessoa; na transferência, quer dizer que nada saiu da conta. Sem resposta, a transferência fica pendente até o aviso ou a consulta.
