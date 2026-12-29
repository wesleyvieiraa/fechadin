# Lançamento - o que fazer, na ordem

Lista para marcar. O detalhe de cada item está no [CLAUDE.md](CLAUDE.md), nos passos indicados. Criar conta, aceitar termos, pagar e digitar credencial é sempre com o dono do projeto.

## 0. Antes de tudo

- [ ] Fazer commit e push das mudanças de `infra/` e `.github/`. O push na `main` dispara os workflows, que vão falhar enquanto não houver servidor e segredos: é esperado.
- [ ] Ter em mãos: cartão para AWS, registro.br e provedores de IA; CPF/CNPJ para o Asaas e a Meta.

## 1. Domínio e Cloudflare (a propagação demora; comece por aqui)

- [ ] Registrar `fechadin.com.br` no registro.br (ou confirmar que o registro é seu).
- [ ] Criar a conta na Cloudflare, adicionar a zona e trocar os nameservers no registro.br (passo 8.1).
- [ ] SSL/TLS Full (strict), Always Use HTTPS, TLS 1.2 e Origin Certificate, guardando `origem.pem` e `origem.key` fora do repositório (passo 8.3).

## 2. Contas que dependem de aprovação (abrir já, em paralelo)

- [ ] AWS: conta por projetos (settings.aws.com), com MFA. A região é a do projeto (us-east-2). Passar para o plano pago antes de divulgar: o gratuito acaba em 6 meses ou com os créditos. Não definir "spend limit", que pausa o projeto; usar alerta em Budgets.
- [ ] Amazon SES: domínio, DKIM, DMARC e pedido de saída do sandbox (passo 11).
- [ ] Asaas de produção (sessão própria).
- [ ] WhatsApp oficial na Meta (sessão própria).
- [ ] Textos legais (sessão própria): publicar antes de abrir o cadastro.
- [x] Receber e-mail em `contato@fechadin.com.br`, que aparece nos textos legais: ativar o Email Routing da Cloudflare, trocar o MX nulo e o SPF `v=spf1 -all` pelos que ela indicar (um SPF só), sem mexer no DKIM e no DMARC, e testar com uma mensagem de fora. Fazer antes de publicar os textos.

## 3. AWS (região us-east-2)

- [ ] Bucket S3 com as três regras de lifecycle (passo 1).
- [ ] IAM Role `fechadin-ec2` (passo 2).
- [ ] Security Group `fechadin-web` (passo 3).
- [ ] EC2 `t3a.medium`, disco criptografado, hop limit 2, Elastic IP e snapshot semanal (passo 4).

## 4. Servidor

- [ ] Preparar: pacotes, swap, SSH, Docker, AWS CLI e usuário `deploy`; conferir `aws s3 ls s3://fechadin-arquivos` (passo 5).
- [ ] Deploy key somente leitura no GitHub e `git clone` (passo 6, itens 1 e 2).
- [ ] Certificados de origem em `infra/certificados/` (passo 6, item 4).
- [ ] Chaves de IA (Anthropic e OpenAI), com limite de gasto em cada painel.
- [ ] Sentry (opcional) e bot do Telegram (opcional).
- [ ] Preencher o `infra/.env` (passo 6, item 3). Gerar `POSTGRES_SENHA` e `ENCRYPTION_KEY` novas e guardar a `ENCRYPTION_KEY` num gerenciador de senhas: sem ela, o 2FA do admin não é recuperado do backup.
- [ ] Primeira subida: build, migrations, seed (ler o QR do 2FA na hora) e `up -d`; apagar `ADMIN_SEED_*` (passo 6, item 5).

Enquanto a Meta ou o Asaas de produção não aprovam, o servidor só sobe com valores nas variáveis deles. Para testar o resto: Asaas com a chave e a URL do sandbox; `META_*` com um texto qualquer (o app sobe, mas nenhuma mensagem sai). Não abrir o cadastro assim.

## 5. Publicação

- [ ] Registros `A` `api` e `ws` para o Elastic IP, com proxy (passo 8.2), e regra WAF dos webhooks (passo 8.4).
- [ ] Três projetos no Pages com os domínios, Access no admin e token da API (passo 8, itens 5 a 7).
- [ ] Chave do GitHub Actions, segredos e variáveis (passos 7 e 9).
- [ ] Actions → rodar `backend`, `frontend`, `frontend-admin` e `landing` por "Run workflow".
- [ ] Conferir `https://api.fechadin.com.br/health`, a landing, a plataforma e o admin.
- [ ] Webhooks da Meta e do Asaas (passo 10) e UptimeRobot e alertas de disco e memória (seção "Observabilidade").

## 6. Depois de no ar, antes de divulgar

- [ ] Teste de restauração do backup numa máquina nova ("Roteiro do teste de restauração", no CLAUDE.md).
- [ ] Exportação e exclusão de conta com o S3 real:
    1. Criar uma empresa de teste, enviar um logo, gerar um orçamento com PDF e mandar uma mídia pelo WhatsApp.
    2. No S3, conferir os objetos em `tenants/<empresa_id>/` e a tag `retencao=midia_bruta` na mídia.
    3. Exportar os dados em Ajustes → Privacidade e abrir o arquivo recebido.
    4. Excluir a conta pelo mesmo lugar (a exclusão é imediata) e conferir que `tenants/<empresa_id>/` ficou vazio.
    5. Olhar os logs do worker: nenhum `AccessDenied`.
- [ ] Um fluxo completo de ponta a ponta: cadastro, e-mail recebido, orçamento pelo WhatsApp, aprovação pelo link e cobrança.
- [ ] Lighthouse da landing no celular (meta: acima de 90), em aba anônima ou pelo https://pagespeed.web.dev:

```bash
npx lighthouse https://fechadin.com.br --form-factor=mobile --view
```
