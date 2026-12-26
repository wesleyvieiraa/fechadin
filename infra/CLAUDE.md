# infra

Infraestrutura do FechaDin: o ambiente local e a produção (EC2 + Cloudflare).

## Local (`docker-compose.dev.yml`)

Sobe só os serviços de apoio (o Evolution Go fica de fora do `infra:up`); api, worker e fronts rodam no host com `pnpm`.

| Serviço     | Imagem                     | Porta no host   | Observação                                                                          |
| ----------- | -------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| `postgres`  | `pgvector/pgvector:pg16`   | 5434            | Banco/usuário/senha `fechadin`; já tem a extensão `vector` disponível               |
| `redis`     | `redis:7-alpine`           | 6380            | AOF ligado (`appendfsync everysec`), `noeviction`, como em produção                 |
| `evolution` | `evoapicloud/evolution-go` | 4000 (só local) | Só com `pnpm infra:whatsapp`; bancos `evogo_auth` e `evogo_users` no mesmo Postgres |

```bash
pnpm infra:up         # da raiz
pnpm infra:whatsapp   # os mesmos e o Evolution Go
pnpm infra:down
```

### Validar com o Evolution Go

O Evolution Go não é oficial: o WhatsApp pode bloquear o número. Use um chip separado, nunca o número pessoal ou o que vai para a API oficial.

1. `pnpm infra:whatsapp`
2. Abra `http://localhost:4000/manager/login` e ative a licença (chave da API: `fechadin-local`). Sem isso ele responde 503.
3. No `backend/.env`, invente um `EVOLUTION_TOKEN` longo.
4. `pnpm --filter @fechadin/backend whatsapp:conectar` cria a instância, aponta o webhook e salva o QR code em `backend/evolution-qr.png`.
5. Com o número conectado, use `WHATSAPP_PROVEDOR=evolution` e reinicie a API e o worker.

### Passar para a API oficial

1. Aprove na Meta os templates de `TemplateWhatsapp`, em `pt_BR`.
2. Preencha as quatro variáveis `META_*` e use `WHATSAPP_PROVEDOR=meta`.
3. No app da Meta, aponte o webhook para `https://<api>/webhooks/whatsapp`, com o `META_VERIFY_TOKEN`, e assine o campo `messages`.

As portas fogem das padrão (5432/6379) porque a máquina de desenvolvimento já tem outros projetos nelas. Mudou a porta aqui = mude o `backend/.env.example` e a tabela de variáveis no `CLAUDE.md` da raiz.

## Produção

Desenho na spec ("Infraestrutura, deploy e custos"): um EC2 t3a.medium em us-east-2 (a spec previa us-east-1; a conta por projetos da AWS fixa a região) com o backend em Docker Compose, Cloudflare na frente e fronts no Cloudflare Pages. Só existem dois ambientes: produção e localhost.

| Arquivo                                                   | Papel                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `backend/Dockerfile`                                      | Targets `api`, `worker` (com Chromium do playwright-core, ffmpeg e Poppler) e `migracao` (drizzle-kit e tsx) |
| `infra/docker-compose.prod.yml`                           | `caddy`, `api`, `worker`, `postgres`, `redis` e, sob demanda, `migracao` (profile `ferramentas`)             |
| `infra/Caddyfile`                                         | TLS com Cloudflare Origin Certificate, `trusted_proxies` da Cloudflare, proxy de `api` e `ws` para a api     |
| `infra/.env.example`                                      | Modelo do `infra/.env` de produção (só no servidor)                                                          |
| `infra/scripts/backup.sh`                                 | Backup avulso (`manual` ou `deploy`) com o código do job `banco.backup`, na imagem do worker                 |
| `infra/scripts/restaurar.sh`                              | Restaura um backup do S3 no banco de produção (faz um backup antes e para api e worker durante)              |
| `infra/scripts/testar-restauracao.sh`                     | Restaura um backup num Postgres descartável e conta as linhas de cada tabela                                 |
| `infra/scripts/contar-linhas.sql`                         | Contagem exata de linhas por tabela, para comparar origem e restauração                                      |
| `.github/workflows/backend.yml`                           | Lint, testes e deploy por SSH                                                                                |
| `.github/workflows/{frontend,frontend-admin,landing}.yml` | Build e `wrangler pages deploy` (via `_publicar-pages.yml`)                                                  |

Limites de memória (somam ~3,2 GB dos 4 GB, mais 2 GB de swap): caddy 128 MB, api 640 MB, worker 1280 MB, postgres 768 MB, redis 384 MB (`maxmemory 256mb`, `noeviction`). Logs em `json-file` com `max-size 10m` e `max-file 5`. Postgres e Redis não publicam porta: só a rede interna do compose os alcança.

O backup do banco roda todo dia às 3h00 (job `banco.backup` no worker), antes das migrations de cada deploy e à mão com `backup.sh`; detalhes em "Backup e restauração", abaixo.

### Passo a passo do primeiro deploy

Os nomes abaixo (`fechadin-arquivos`, `fechadin-ec2`, `/opt/fechadin`, usuário `deploy`) são sugestões; mudou algum, mude também onde ele aparece (`PASTA_SERVIDOR` no `backend.yml`, `projeto` nos workflows dos fronts).

#### 1. Bucket S3 (console da AWS, us-east-2)

1. S3 → Create bucket `fechadin-arquivos`, região `us-east-2`.
2. **Block Public Access:** as quatro opções marcadas. Object Ownership: "Bucket owner enforced" (ACLs desligadas).
3. **Default encryption:** SSE-S3 (Amazon S3 managed keys). Bucket Key pode ficar ligado.
4. Versioning: desligado (o lifecycle apaga de fato).
5. Management → Lifecycle rules, três regras:

| Regra                 | Filtro                         | Ação                                        |
| --------------------- | ------------------------------ | ------------------------------------------- |
| `backups-14-dias`     | Prefixo `backups/`             | Expire current versions of objects: 14 dias |
| `midia-bruta-30-dias` | Tag `retencao` = `midia_bruta` | Expire current versions of objects: 30 dias |
| `uploads-incompletos` | Todo o bucket                  | Delete incomplete multipart uploads: 7 dias |

A mídia fica em `tenants/{empresa_id}/midias/`, e o filtro de prefixo do S3 não aceita curinga no meio: por isso a regra de 30 dias usa a tag que o `ArmazenamentoUtil.enviarMidia` grava em cada upload.

#### 2. IAM Role da instância

1. IAM → Roles → Create role → Trusted entity "AWS service" → EC2. Nome `fechadin-ec2`.
2. Sem policy gerenciada; adicione uma inline policy (`fechadin-s3`):

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": ["s3:PutObject", "s3:PutObjectTagging", "s3:GetObject", "s3:DeleteObject"],
            "Resource": "arn:aws:s3:::fechadin-arquivos/*"
        },
        {
            "Effect": "Allow",
            "Action": "s3:ListBucket",
            "Resource": "arn:aws:s3:::fechadin-arquivos"
        }
    ]
}
```

Além das três ações da spec: `s3:ListBucket` (a exportação e a exclusão da conta listam o prefixo da empresa) e `s3:PutObjectTagging` (a tag da mídia bruta).

#### 3. Security Group (`fechadin-web`)

- **Entrada 80 e 443 (TCP):** só os ranges da Cloudflare, IPv4 e IPv6, de https://www.cloudflare.com/ips/ (os mesmos do `Caddyfile`). Uma regra por range; cabe no limite padrão de 60 regras.
- **Entrada 22 (TCP):** `0.0.0.0/0`, porque os runners do GitHub Actions não têm IP fixo. A proteção é login só por chave, senha desligada e `fail2ban` (passo 5).
- Saída: tudo liberado (padrão).

#### 4. EC2

1. Launch instance: Ubuntu Server 24.04 LTS (x86_64), `t3a.medium`.
2. Key pair: crie uma (`fechadin-admin`) para o seu acesso.
3. Storage: 40 GB gp3, **Encrypted** marcado.
4. Security Group `fechadin-web`; Advanced details → IAM instance profile `fechadin-ec2`.
5. Advanced details → Metadata: IMDSv2 "Required" e **Metadata response hop limit = 2**. Com 1, o SDK dentro do container não alcança a credencial da role.
6. Depois de criada: Elastic IPs → Allocate → Associate à instância.
7. Snapshot semanal do EBS: EC2 → Lifecycle Manager → Create policy (EBS snapshot), alvo a tag da instância/volume, a cada 7 dias, reter 4.

#### 5. Preparar o servidor (SSH com a chave `fechadin-admin`, usuário `ubuntu`)

```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install fail2ban git curl

# Swap de 2 GB (o build roda no servidor)
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# SSH: só chave, sem root. O arquivo 00- vale antes dos que a imagem já traz em sshd_config.d
printf 'PasswordAuthentication no\nPermitRootLogin no\n' | sudo tee /etc/ssh/sshd_config.d/00-fechadin.conf
sudo systemctl restart ssh
sudo systemctl enable --now fail2ban
sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin) '   # as duas linhas devem dizer "no"

# Docker (script oficial) e AWS CLI (usado pelo backup.sh; a credencial vem da role)
curl -fsSL https://get.docker.com | sudo sh
sudo snap install aws-cli --classic

# Usuário do deploy, no grupo docker
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo install -d -o deploy -g deploy /opt/fechadin
```

Confira a role: `aws s3 ls s3://fechadin-arquivos` deve responder sem erro.

#### 6. Código, `.env` e certificado no servidor

1. Como `deploy` (`sudo -iu deploy`), crie a deploy key do repositório: `ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""`, e cadastre o `~/.ssh/id_ed25519.pub` no GitHub (repositório → Settings → Deploy keys, **somente leitura**).
2. `git clone git@github.com:<dono>/fechadin.git /opt/fechadin`
3. `cp /opt/fechadin/infra/.env.example /opt/fechadin/infra/.env && chmod 600 /opt/fechadin/infra/.env` e preencha (senha do Postgres com `openssl rand -hex 24`, `ENCRYPTION_KEY` com `openssl rand -hex 32`, `S3_BUCKET=fechadin-arquivos`). Valor com `$`, como a chave do Asaas, vai entre aspas simples.
4. Certificado de origem (passo 8.3): faça antes os itens 1 a 3 do passo 8; `mkdir -p /opt/fechadin/infra/certificados`, grave ali `origem.pem` e `origem.key`, com `chmod 600`. A pasta está no `.gitignore`.
5. Primeira subida, de `/opt/fechadin/infra`:

```bash
docker compose -f docker-compose.prod.yml --profile ferramentas build
docker compose -f docker-compose.prod.yml run --rm migracao              # migrations
docker compose -f docker-compose.prod.yml run --rm migracao pnpm db:seed # funcionalidades, planos e primeiro admin
docker compose -f docker-compose.prod.yml up -d
```

Depois do seed, apague `ADMIN_SEED_*` do `.env`. O seed roda só nesta primeira subida: o workflow `backend` executa apenas as migrations, e toda mudança em dados de um banco existente vai numa migration nova.

A api e o worker não sobem com provedor `simulado` nem sem as credenciais do provedor escolhido (`META_*`, `SMTP_*`, `ASAAS_*`): `docker compose -f docker-compose.prod.yml logs api` diz qual variável falta.

#### 7. Chave do GitHub Actions

1. Na sua máquina: `ssh-keygen -t ed25519 -f fechadin-actions -N "" -C "github-actions"`.
2. No servidor, acrescente o `fechadin-actions.pub` em `/home/deploy/.ssh/authorized_keys` (dono `deploy`, `chmod 600`).
3. `ssh-keyscan -t ed25519 <ip-elastico>` gera a linha do `SSH_KNOWN_HOSTS`; confira a impressão digital com `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` no servidor.

#### 8. Cloudflare

1. **Zona:** adicione `fechadin.com.br` (plano Free) e troque os nameservers no registro.br pelos que a Cloudflare indicar.
2. **DNS:** registros `A` `api` e `ws` → IP elástico, **Proxied** (nuvem laranja). A raiz, `app` e `admin` entram pelos domínios do Pages (item 5).
3. **SSL/TLS:** modo **Full (strict)**; Edge Certificates → Always Use HTTPS ligado e Minimum TLS 1.2. Origin Server → Create Certificate (RSA, hosts `*.fechadin.com.br` e `fechadin.com.br`, 15 anos): o certificado vira `origem.pem` e a chave privada `origem.key` (passo 6.4). A chave só aparece nessa tela.
4. **WAF para `/webhooks/*`:** Security → WAF → Custom rules → Create rule `webhooks`: expressão `(http.host eq "api.fechadin.com.br" and starts_with(http.request.uri.path, "/webhooks/"))`, ação **Skip** com todas as opções marcadas (demais custom rules, rate limiting, managed rules, Security Level, Browser Integrity Check, Super Bot Fight Mode quando disponível). Segundo a documentação da Cloudflare, o **Bot Fight Mode do plano Free não pode ser pulado por regra**: deixe-o **desligado** (Security → Bots) enquanto a zona estiver no Free, ou as chamadas da Meta e do Asaas podem levar desafio. Confira ao configurar.
5. **Pages:** crie três projetos de Direct Upload, com a branch de produção `main`: `fechadin-landing`, `fechadin-app` e `fechadin-admin` (no painel, Workers & Pages → Create → Pages → Upload assets, ou `npx wrangler pages project create fechadin-app --production-branch=main`). Em cada um, Custom domains: `fechadin.com.br` (landing), `app.fechadin.com.br` e `admin.fechadin.com.br`.
6. **Access no admin:** Zero Trust → Access → Applications → Add → Self-hosted, domínio `admin.fechadin.com.br`, policy Allow com os e-mails da equipe (login por One-time PIN). Proteja também o `fechadin-admin.pages.dev` e as prévias (no projeto do Pages: Settings → General → Access policy), senão o endereço do Pages escapa do Access.
7. **Token da API:** My Profile → API Tokens → Create Token → Custom: permissão `Account` → `Cloudflare Pages` → `Edit`, só na sua conta. Anote também o Account ID (barra lateral da visão da conta).

#### 9. Segredos do GitHub Actions

Repositório → Settings → Secrets and variables → Actions:

| Nome                                                                           | Tipo     | Valor                                                          |
| ------------------------------------------------------------------------------ | -------- | -------------------------------------------------------------- |
| `SSH_HOST`                                                                     | Secret   | IP elástico do EC2                                             |
| `SSH_USUARIO`                                                                  | Secret   | `deploy`                                                       |
| `SSH_CHAVE_PRIVADA`                                                            | Secret   | Conteúdo de `fechadin-actions` (a privada, passo 7)            |
| `SSH_KNOWN_HOSTS`                                                              | Secret   | Saída do `ssh-keyscan` do passo 7                              |
| `CLOUDFLARE_API_TOKEN`                                                         | Secret   | Token do passo 8.7                                             |
| `CLOUDFLARE_ACCOUNT_ID`                                                        | Secret   | Account ID da Cloudflare                                       |
| `NEXT_PUBLIC_CONTATO_URL`                                                      | Variable | Botão do plano Empresarial na landing; vazio mostra "Em breve" |
| `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | Variable | Medição da landing; vazio desliga                              |
| `SENTRY_DSN_FRONTEND`, `SENTRY_DSN_ADMIN`, `SENTRY_DSN_LANDING`                | Variable | DSNs dos fronts; vazio desliga                                 |

Nenhuma chave da AWS. Depois disso, um push na `main` faz o deploy do que mudou (mudança em `packages/` dispara todos); cada workflow também roda à mão por "Run workflow". Push feito antes destes segredos e do servidor pronto termina em erro, sem efeito.

#### 10. Webhooks externos

- Meta: `https://api.fechadin.com.br/webhooks/whatsapp`, com o `META_VERIFY_TOKEN` (ver "Passar para a API oficial").
- Asaas: `https://api.fechadin.com.br/webhooks/pagamentos/asaas`, com o `ASAAS_WEBHOOK_TOKEN` como token de autenticação.
- UptimeRobot e alertas de disco e memória: seção "Observabilidade", abaixo.

#### 11. E-mail (Amazon SES, us-east-2)

1. SES → Identities → Create identity → Domain `fechadin.com.br`, com Easy DKIM. Grave na Cloudflare os três CNAMEs indicados, como **DNS only**.
2. DMARC: registro TXT `_dmarc` com `v=DMARC1; p=none; rua=mailto:<um e-mail seu>`.
3. Account dashboard → Request production access. No sandbox o SES só entrega para endereços verificados.
4. SMTP settings → Create SMTP credentials. No `infra/.env`: `SMTP_HOST=email-smtp.us-east-2.amazonaws.com`, `SMTP_PORT=587`, `SMTP_USUARIO` e `SMTP_SENHA` com o par gerado.

#### 12. WhatsApp pelo Evolution Go (antes da API oficial)

O `docker-compose.prod.yml` traz os serviços `evolution-bancos` e `evolution` (porta só em `127.0.0.1:4000` do servidor). Use um chip separado: o WhatsApp pode bloquear o número. Quando passar para a Meta, troque `WHATSAPP_PROVEDOR` para `meta` e remova os dois serviços.

1. No `infra/.env`: `WHATSAPP_PROVEDOR=evolution`, `EVOLUTION_URL=http://evolution:4000`, `EVOLUTION_CHAVE_GERAL` e `EVOLUTION_TOKEN` (cada um com `openssl rand -hex 24`). Depois do deploy (ou `up -d`), api, worker e evolution sobem juntos.
2. Túnel da sua máquina: `ssh -i <chave> -L 4000:127.0.0.1:4000 ubuntu@<ip>`; abra `http://localhost:4000/manager/login`, entre com a `EVOLUTION_CHAVE_GERAL` e ative a licença (sem isso ele responde 503).
3. Criar a instância e apontar o webhook (o `whatsapp:conectar` do desenvolvimento serve a `host.docker.internal`, não a este desenho): no servidor, com as duas chaves do `.env`, `POST /instance/create` (cabeçalho `apikey` = chave geral, corpo `{"name":"fechadin","token":"<EVOLUTION_TOKEN>"}`) e `POST /instance/connect` (`apikey` = `EVOLUTION_TOKEN`, corpo `{"webhookUrl":"http://api:3333/webhooks/whatsapp","subscribe":["MESSAGE"],"immediate":true}`); o QR code vem em `GET /instance/qr`.

### Operação

Comandos de `/opt/fechadin/infra`, com `dc="docker compose -f docker-compose.prod.yml"`:

```bash
$dc ps                                  # estado e saúde
$dc logs -f --tail=200 api worker       # logs
$dc up -d                               # depois de editar o .env (o restart não relê o arquivo)
bash scripts/backup.sh manual           # backup avulso
bash scripts/restaurar.sh backups/fechadin-<data>-deploy.dump
bash scripts/testar-restauracao.sh backups/fechadin-<data>-diario.dump
```

O deploy (`backend.yml`) faz, no servidor: `git pull --ff-only` → `build` → `backup.sh deploy` (na imagem nova do worker) → `run --rm migracao` → `up -d` (recriando o caddy) → até 60 s esperando `/health` responder 200 direto na api e pelo Caddy. Falhou a checagem, o job mostra `ps` e o log da api e termina com erro; os containers novos continuam no ar.

Nada de segredo em arquivo versionado: `.env` e `certificados/` ficam fora do git, só o `.env.example` entra.

## Backup e restauração

### Como o backup é feito

Um único código gera todos os backups: `BackupUtil.gerar` (`backend/src/modulos/sistema/backup.util.ts`) roda o `pg_dump` em formato custom (`--compress=9`, lido pelo `pg_restore`) num arquivo temporário e envia pelo `ArmazenamentoUtil.enviarBackup` para `backups/` no bucket, que a regra `backups-14-dias` apaga depois de 14 dias. A senha do banco vai ao `pg_dump` pelas variáveis do libpq, nunca pela linha de comando.

| Quando                     | Quem chama                                                   | Chave                                           |
| -------------------------- | ------------------------------------------------------------ | ----------------------------------------------- |
| Todo dia às 3h00           | Job agendado `banco.backup` (fila `agendados`, 3 tentativas) | `backups/fechadin-AAAAMMDD-diario.dump`         |
| Antes das migrations       | Deploy: `backup.sh deploy` → `node dist/backup.js deploy`    | `backups/fechadin-AAAAMMDDTHHMMSSZ-deploy.dump` |
| À mão / antes de restaurar | `backup.sh manual` (o `restaurar.sh` chama sozinho)          | `backups/fechadin-AAAAMMDDTHHMMSSZ-manual.dump` |

- O diário é idempotente: o nome leva o dia de Brasília e, se o arquivo do dia já existe, o job termina sem rodar o `pg_dump`. Falha no meio não deixa arquivo pela metade (o S3 só grava o objeto inteiro; o provedor local copia com outro nome e renomeia).
- O `pg_dump` precisa ser da versão do servidor (16) ou mais nova. A imagem do worker instala o `postgresql-client-16` do repositório oficial do PostgreSQL; no desenvolvimento, aponte `PG_DUMP_CAMINHO` para o executável (ex.: `C:\Program Files\PostgreSQL\18\bin\pg_dump.exe`). Um dump feito por `pg_dump` mais novo só é lido por `pg_restore` da mesma versão ou mais nova.
- Falha esgotada vai para a lista de falhas da fila `agendados` e para o Sentry, como qualquer job.

No desenvolvimento, com `ARMAZENAMENTO_PROVEDOR=local`, o arquivo vai para `backend/arquivos-locais/backups/`:

```bash
pnpm --filter @fechadin/backend banco:backup manual
```

### Restaurar em produção

```bash
cd /opt/fechadin/infra
aws s3 ls s3://fechadin-arquivos/backups/                       # escolha o backup
bash scripts/restaurar.sh backups/fechadin-20261218-diario.dump  # pede para digitar RESTAURAR
```

O `restaurar.sh` faz um backup `manual` do estado atual, restaura num banco novo (`fechadin_restauracao`; falhou, o atual não é tocado), para api e worker, troca os nomes dos bancos e sobe os dois de novo. O anterior fica em `fechadin_anterior`: apague depois de conferir, porque ainda guarda dados de contas excluídas depois do backup. O Redis não entra no backup: jobs em andamento na hora da restauração podem precisar ser reprocessados pelo admin.

### Roteiro do teste de restauração numa máquina nova

Antes do lançamento e a cada trimestre. A máquina nova pode ser um EC2 temporário (com a role `fechadin-ec2`) ou qualquer computador com Docker e AWS CLI com leitura no bucket; o banco de produção não é tocado.

1. **Preparar:** instale Docker, AWS CLI e git; clone o repositório. Confira o acesso: `aws s3 ls s3://fechadin-arquivos/backups/`.
2. **Contar a origem** (no servidor de produção, de `/opt/fechadin/infra`), logo depois de um backup avulso, para a diferença ficar só no que foi gravado entre os dois comandos:

    ```bash
    bash scripts/backup.sh manual
    docker compose -f docker-compose.prod.yml exec -T postgres psql -U fechadin -d fechadin -X -A -F ' ' -t < scripts/contar-linhas.sql > contagem-origem.txt
    ```

3. **Restaurar** (na máquina nova, da raiz do repositório), com a chave que o `backup.sh` mostrou:

    ```bash
    S3_BUCKET=fechadin-arquivos bash infra/scripts/testar-restauracao.sh backups/fechadin-<data>-manual.dump | tee restauracao.txt
    ```

    O script sobe um `pgvector/pgvector:pg16` vazio, roda o `pg_restore --exit-on-error --single-transaction`, mostra o tempo e as linhas por tabela e apaga o container (`MANTER=1` deixa ele na porta 5499).

4. **Comparar:** `diff --strip-trailing-cr contagem-origem.txt <(grep -E '^[a-z_]+\.' restauracao.txt)`. Tabelas iguais = ok; diferença só pode aparecer em tabelas muito escritas (`mensagens`, `ia_usos`, `registros_acesso`) e ser pequena.
5. **Subir a aplicação contra o banco restaurado** (opcional, mais completo): com `MANTER=1`, aponte o `DATABASE_URL` de um `backend/.env` local para `postgres://fechadin:fechadin@localhost:5499/fechadin`, rode `pnpm --filter @fechadin/backend db:migrate` (não deve haver migration pendente além das do deploy seguinte) e entre no admin.
6. **Registrar** a data, o backup usado, o tempo da restauração e o resultado da comparação; apague os arquivos de contagem e o container (`docker rm -f fechadin-teste-restauracao`).

## Observabilidade

### No código

- **Sentry** na api e no worker (`SENTRY_DSN` no `infra/.env`), no `frontend` e no `frontend-admin` (`VITE_SENTRY_DSN`) e na landing (`NEXT_PUBLIC_SENTRY_DSN`); vazio desliga. Crie um projeto por app no plano gratuito. Nos fronts, o DSN entra no build pelas variáveis do repositório no GitHub (Settings → Secrets and variables → Actions → Variables): `SENTRY_DSN_FRONTEND`, `SENTRY_DSN_ADMIN` e `SENTRY_DSN_LANDING`. Os eventos levam `empresa_id` como tag e nenhum dado pessoal (sem usuário, cabeçalhos, corpo nem query; tokens e ids do caminho viram `:id`).
- **Logs** do pino em JSON com `request_id` (também no cabeçalho `x-request-id` da resposta), `job_id`, `fila`, `job` e `empresa_id`; rotação pelo `json-file` do compose.
- **`GET /health`**: Postgres, Redis e total da fila de falhas, com 3 s por verificação. Responde 503 e `status: "fora"` quando Postgres ou Redis não respondem; com mais de 10 falhas, 200 e `status: "alerta"`, para o deploy não travar por falha antiga.
- **Alerta das filas** no sino do admin e no Telegram: mais de 10 jobs na lista de falhas ou job pronto há mais de 5 min, no máximo uma vez por hora. Quem confere é o worker, a cada minuto: com o worker parado não sai alerta das filas, e quem avisa é o monitor de palavra-chave do UptimeRobot (quando as falhas se acumulam) ou o próprio deploy.

### Fora do código (configurar à mão)

**UptimeRobot** (plano gratuito, intervalo de 5 min). Contatos de alerta: e-mail e Telegram (integração nativa do UptimeRobot, em My Settings → Alert Contacts).

| Monitor              | Tipo    | Alvo                                 | Alerta quando                               |
| -------------------- | ------- | ------------------------------------ | ------------------------------------------- |
| API                  | HTTP(s) | `https://api.fechadin.com.br/health` | Status fora de 2xx (Postgres ou Redis fora) |
| API - fila de falhas | Keyword | `https://api.fechadin.com.br/health` | A resposta contém `"status":"alerta"`       |
| Landing              | HTTP(s) | `https://fechadin.com.br`            | Status fora de 2xx                          |
| Plataforma           | HTTP(s) | `https://app.fechadin.com.br`        | Status fora de 2xx                          |

**Disco acima de 80% e memória acima de 90% no EC2.** Escolha um:

1. **CloudWatch:** o EC2 não publica disco nem memória sozinho. Instale o CloudWatch Agent com `disk_used_percent` (ponto de montagem `/`) e `mem_used_percent`, crie um alarme para cada (> 80 e > 90, 2 pontos de 5 min) ligado a um tópico SNS com e-mail, e acrescente `CloudWatchAgentServerPolicy` à IAM Role da instância. Métricas customizadas e alarmes podem sair do nível gratuito: confira o preço antes.
2. **Script no cron do host** (sem custo): a cada 5 min, lê `df --output=pcent /` e `free` e, passando do limite, manda mensagem pelo bot do Telegram (`TELEGRAM_BOT_TOKEN`, para o chat de quem está de plantão). Guarde a hora do último aviso num arquivo, para não repetir a cada execução.

## Blog: publicação e Search Console

- **Ordem do primeiro deploy:** backend (com as migrations) antes da landing, que lê os posts da API durante o build.
- **Publicação:** token fine-grained do GitHub, restrito ao repositório, com escrita em Actions, em `GITHUB_PUBLICACAO_TOKEN`; `GITHUB_REPOSITORIO` no formato `dono/repositorio`.
- **Search Console:** ativar a Search Console API em um projeto do Google Cloud, criar uma conta de serviço com chave JSON e dar a ela acesso de leitura à propriedade no Search Console. `client_email` vai em `SEARCH_CONSOLE_EMAIL`, `private_key` em `SEARCH_CONSOLE_CHAVE_PRIVADA` (com os `\n`) e a propriedade, como `sc-domain:fechadin.com.br`, em `SEARCH_CONSOLE_PROPRIEDADE`.
