# Tempo Real (Socket.IO)

Socket.IO com `@socket.io/redis-adapter` no servidor (processo da API) e `@socket.io/redis-emitter` nos workers, que emitem sem passar pela API.

| Arquivo              | O que faz                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `servidor.ts`        | `iniciarTempoReal(app)`, chamado só em `entrypoints/api.ts`: confere a origem e a sessão e põe o socket nas salas |
| `servidor-admin.ts`  | `iniciarTempoRealAdmin(app)`: o servidor do painel administrativo, com a origem e o cookie do admin               |
| `tempo-real.util.ts` | `emitirParaEmpresa(empresaId, evento, dados)` e `emitirParaAdmin(evento, dados)`, usados pela API e pelo worker   |

O caminho é `CAMINHO_TEMPO_REAL` (`/web/tempo-real`), dentro de `/web` porque o cookie da sessão só é enviado ali. O admin tem outro servidor em `CAMINHO_TEMPO_REAL_ADMIN` (`/admin/tempo-real`), pelo mesmo motivo, com canal próprio no Redis (`PREFIXO_CANAL_ADMIN`); os dois usam `destroyUpgrade: false` para dividir o mesmo HTTP. Os eventos do admin ficam no tipo `EventosTempoRealAdmin`.

## Regras

- **Evento é aviso, não dado.** O payload leva só o necessário para o front saber o que mudou (`{ orcamento_id, etapa }`); o front invalida a query do TanStack Query e busca o estado pela API. Nunca mande o recurso inteiro pelo socket.
- **Autenticação por cookie no handshake.** O servidor decide as salas do socket; o cliente nunca escolhe em qual sala entrar.
- **Emita depois do commit**, como os jobs.
- **Sem polling no front** quando existir evento para aquilo; consulta pela API só ao (re)conectar, para recuperar o que pode ter sido perdido.

## Salas

Já existem `empresa:{empresa_id}` e `admin`; as outras entram com a primeira tela que precisar delas.

| Sala                       | Quem entra                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `empresa:{empresa_id}`     | Todos os usuários logados da empresa                                                                            |
| `usuario:{usuario_id}`     | O próprio usuário                                                                                               |
| `orcamento:{orcamento_id}` | Telas abertas daquele orçamento (entrada validada pelo servidor: o orçamento precisa ser da empresa do usuário) |
| `admin`                    | Administradores logados                                                                                         |

## Eventos

Já são emitidos `orcamento.gerado` (job `orcamento.renderizar`), `orcamento.visualizado`, `orcamento.aprovado` e `orcamento.alteracao_solicitada` (rotas `/publico`) e `assinatura.atualizada` (rotas de assinatura, webhook e verificação de atraso) e `atendimento.atualizado` (rotas de atendimento) e `catalogo.atualizado` (rotas do catálogo e resposta à oferta no WhatsApp); os outros entram com os seus módulos.

| Evento                           | Quando                                                                                       | Payload                    |
| -------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------- |
| `orcamento.processando`          | Cada etapa do processamento (mídia, IA, PDF)                                                 | `{ orcamento_id, etapa }`  |
| `orcamento.gerado`               | PDF da versão pronto                                                                         | `{ orcamento_id, versao }` |
| `orcamento.visualizado`          | Primeira visualização do link público                                                        | `{ orcamento_id }`         |
| `orcamento.aprovado`             | Cliente final aprovou                                                                        | `{ orcamento_id }`         |
| `orcamento.alteracao_solicitada` | Cliente final pediu alteração                                                                | `{ orcamento_id }`         |
| `pagamento.recebido`             | Pagamento do cliente final confirmado ou estornado                                           | `{ orcamento_id }`         |
| `recebimento.atualizado`         | Aviso do provedor sobre a conta de recebimento: situação, saldo ou transferência             | nenhum                     |
| `assinatura.atualizada`          | Mudança de status/plano                                                                      | `{ empresa_id }`           |
| `catalogo.atualizado`            | Item do catálogo criado, editado ou excluído, na tela ou pela conversa                       | nenhum                     |
| `atendimento.atualizado`         | Na empresa: resposta do suporte ou mudança de situação. No admin: também mensagem da empresa | `{ atendimento_id }`       |
| `notificacao.criada` (admin)     | Alerta novo no sino do admin                                                                 | `{ notificacao_id }`       |
| `painel.atualizado` (admin)      | Cadastro, assinatura ou orçamento gerado                                                     | Nenhum                     |

Nomes `<entidade>.<particípio>` em pt-BR. Evento novo entra nesta tabela e no tipo compartilhado de eventos do `@fechadin/shared` (front e back tipados pelo mesmo mapa).
