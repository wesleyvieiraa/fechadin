# Filas e Jobs (BullMQ)

Trabalho que não precisa responder na requisição roda no **worker**, em filas do BullMQ sobre o Redis. Uma fila por tipo de trabalho, para que um PDF pesado nunca atrase uma resposta no WhatsApp.

```
filas/
├── filas.ts       # definição das filas (Queue), opções padrão e o mapa `FILAS` (nome → fila); os nomes (`NomeFila`) ficam no @fechadin/shared
├── workers.ts     # iniciarWorkers(): um Worker por fila, com a concorrência da tabela abaixo
└── agendados.ts   # jobs repetidos (job schedulers do BullMQ), registrados na subida do worker
```

Os **processadores** de cada job ficam no módulo dono (`modulos/<modulo>/<modulo>.jobs.ts`); `workers.ts` só liga fila → processador.

## Filas

| Fila         | Jobs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Concorrência | Tentativas                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------------------- |
| `entrada`    | `conversa.processar` (espera o silêncio da conversa e a leitura das mídias), `cadastro.continuar` (cadastro de número sem conta, texto cifrado nos dados)                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 10           | 3                               |
| `midia`      | `midia.extrair` (baixa, lê e transcreve arquivo ou link)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 3            | 3                               |
| `ia`         | `orcamento.montar` (extração, edição, fotos e resposta, uma conversa por vez), `blog.redigir_post`, `blog.revisar_post`, `catalogo.gerar_embeddings` (vetores que faltam de uma empresa) e `catalogo.indexar_historico` (itens dos orçamentos enviados)                                                                                                                                                                                                                                                                                                                                                                        | 5            | 1 (o fallback fica no `IaUtil`) |
| `pdf`        | `orcamento.renderizar`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2            | 3                               |
| `saida`      | `whatsapp.enviar_codigo` e `email.enviar_codigo` (código cifrado nos dados), `whatsapp.avisar_orcamento` (visita e resposta do cliente), `whatsapp.enviar` (resposta da conversa), `whatsapp.avisar_sem_acesso`, `whatsapp.responder_cadastro` (texto cifrado nos dados), `email.avisar_inatividade` e `whatsapp.avisar_inatividade` (conta sem uso), `email.encaminhar_pedido_titular`, `email.avisar_resposta_atendimento` (resposta do suporte), `atendimento.alertar_admin` (mensagem da empresa vira alerta no sino e no Telegram), `conversao.enviar` (cadastro e assinatura para Meta e Google Ads); até 10 por segundo | 5            | 5                               |
| `pagamentos` | `pagamento.webhook` (assinaturas e contas de recebimento), `assinatura.encerrar_cobranca` (conta excluída; 8 tentativas)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 3            | 5                               |
| `agendados`  | `cambio.sincronizar`, `ia.verificar_gastos`, `assinaturas.verificar_atraso`, `midias.limpar`, `banco.backup`, `orcamentos.expirar`, `acessos.limpar`, `gateway_logs.limpar`, `contas.verificar_inatividade`, `blog.sincronizar_buscas`, `blog.agendar_rascunho`, `blog.verificar_revisoes`, `blog.publicar_site` e `blog.acompanhar_publicacao` (deploy da landing), `catalogo.atualizar_indices` (enfileira os dois jobs do catálogo para as empresas com o recurso no plano), `conta.remover_arquivos` (na hora da exclusão da conta e de novo uma hora depois; 8 tentativas)                                                | 1            | 3                               |

Nomes de job: `<entidade>.<verbo no infinitivo>` em `snake_case` quando composto. Job novo entra nesta tabela.

## Regras

- **Worker novo** usa `calcularEspera` como `backoffStrategy`. A fila já abre a conexão `redis` ao ser importada: não chame `redis.connect()` nos entrypoints.

- **Idempotência:** rodar o job duas vezes não envia duas mensagens nem cobra duas vezes. Use o `jobId` determinístico do BullMQ (``jobId: `whatsapp.enviar-${mensagemId}` ``; o `:` não é aceito) e confira no banco se o efeito já aconteceu (ex.: mensagem com `processada_em`, evento de webhook já processado).
- **Enfileire depois do commit**, nunca dentro da transação.
- **Dados do job mínimos e serializáveis:** ids, nunca objetos grandes nem o body cru do webhook (que já foi gravado). Todo job com dono leva `empresa_id` nos dados, para rastrear e limitar por empresa.
- **Retentativa** com backoff exponencial (2 s, 8 s, 32 s); esgotadas as tentativas, o job fica na lista de falhas (guardada por 7 dias) para reprocessar pelo admin: Sistema → Falhas ou o Bull Board. Fila nova entra em `NomeFila` e no mapa `FILAS`, e aparece sozinha nas telas.
- **Falha que deve tentar de novo lança exceção**; falha definitiva (ex.: 400 do provedor) usa `UnrecoverableError` do BullMQ e avisa quem precisa (tenant ou admin).
- **Debounce do agrupamento:** cada mensagem tem o seu `conversa.processar`, com `delay` do tempo de agrupamento (configurado no admin, padrão 45 s), ou de 8 s na resposta curta fora da etapa `livre`; o job só segue se ela ainda for a última da conversa. "Pronto" e a confirmação não esperam.
- **Agendados** usam `upsertJobScheduler` do BullMQ em `agendados.ts` (com id fixo para não duplicar ao reiniciar; `orcamentos.expirar` de hora em hora, `cambio.sincronizar` às 13h30 e 18h00, `ia.verificar_gastos` de hora em hora, `catalogo.atualizar_indices` aos 25 minutos de cada hora, `blog.sincronizar_buscas` às 6h00, `blog.agendar_rascunho` às segundas às 8h00 (só age na primeira do mês) e `blog.verificar_revisoes` às 8h30 (só age 60 dias depois da última), `banco.backup` às 3h00, `midias.limpar` às 3h20 (também apaga as mensagens com mais de 90 dias), `acessos.limpar` às 3h40, `gateway_logs.limpar` às 3h50, `contas.verificar_inatividade` às 10h00 (avisa no WhatsApp) e `assinaturas.verificar_atraso` de hora em hora, das 9h10 às 20h10, porque avisa no WhatsApp), nunca cron do sistema operacional. Horários em Brasília.
- **Alerta das filas:** o worker confere a cada minuto (`setInterval`, de propósito fora das filas, para avisar mesmo com `agendados` parada) a lista de falhas e a espera dos jobs (`sistema/alerta-filas.util.ts`): mais de 10 falhas ou job pronto há mais de 5 min vira notificação no sino do admin e no Telegram, no máximo uma vez por hora por fila. O `/health` mostra o total de falhas.
- **Logs e Sentry:** cada job roda num contexto com `job_id`, `fila`, `job` e `empresa_id` (de `job.data`), que entram em toda linha de log; job que esgotou as tentativas (ou lançou `UnrecoverableError`) vai para o Sentry.
- O Redis roda com `maxmemory-policy noeviction` e AOF ligado (já configurado no `infra/docker-compose.dev.yml`).

## Estrutura de um Processador

```ts
// modulos/orcamentos/orcamentos.jobs.ts
import type { Job } from "bullmq";

import * as OrcamentoPdfUtil from "./orcamento-pdf.util";

export type DadosRenderizarOrcamento = {
    empresa_id: string;
    orcamento_versao_id: string;
};

export const processarRenderizarOrcamento = async (job: Job<DadosRenderizarOrcamento>) => {
    const { empresa_id, orcamento_versao_id } = job.data;

    await OrcamentoPdfUtil.renderizar(empresa_id, orcamento_versao_id);
};
```

O processador é fino como o controller: lê `job.data` e chama o util. A lógica fica no util do módulo, testável sem fila.
