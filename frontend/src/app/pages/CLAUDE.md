# Pages - Telas

Páginas ficam em `src/app/pages/`, uma pasta por área. Todas são componentes funcionais com hooks e seguem o `DESIGN.md`. As regras de negócio que a tela aplica estão na spec (`docs/especificacao-tecnica.md`), não aqui.

```
pages/
├── auth/        # Login, cadastro, validação do WhatsApp, esqueceu senha (fora da sessão)
├── assistente/  # Assistente inicial em três passos (/assistente/marca, /contato, /condicoes); cada um salva sozinho
├── publico/     # Orçamento público /o/:token: visualizar, aprovar, pedir alteração (sem login, noindex)
└── home/
    ├── HomePage.tsx        # Shell da área logada: menu, tempo real e <Routes> dos módulos
    ├── MenuPrincipal.tsx   # Coluna lateral no computador; cabeçalho e barra inferior no celular
    ├── painel/        # Painel com as três métricas (enviados no mês, taxa de fechamento, valor fechado no mês)
    ├── ajuda/         # Atendimentos com o suporte: lista (/ajuda), abertura (/ajuda/novo) e conversa (/ajuda/:id), com anexos
    ├── ajustes/       # Editor do modelo com prévia ao vivo e dados da empresa (/ajustes/empresa, /contato, /condicoes), /ajustes/privacidade e, em `assinatura/`, /ajustes/assinatura (plano, troca, pacote extra e faturas); em `recebimentos/`, /ajustes/recebimentos (conta, saldo e transferências, só para o dono)
    ├── clientes/      # Lista, detalhe com o histórico de orçamentos, cadastro e exclusão em modal
    ├── catalogo/      # Itens com preço, cadastro, edição e exclusão em modal; importação com o modelo de planilha de `public/`; fora do plano, o convite de upgrade
    ├── AvisoAssinatura.tsx  # Faixa no topo de todas as telas quando a assinatura está em atraso ou parada
    ├── FaixaSuporte.tsx     # Faixa fixa da sessão aberta pelo admin ("Entrar como cliente"), com o modo e "Sair do modo suporte"
    └── <modulo>/      # orcamentos...
```

## Rotas

- `router/Rotas.tsx` decide o que renderizar a partir da sessão (`useUsuarioLogado`): telas de `auth/`, onboarding inicial, ou o `HomePage`. Com a senha provisória do cadastro pelo WhatsApp (`usuario.senha_provisoria`), só a `auth/CriarSenhaPage` abre. A rota `/o/:token` não depende de sessão.
- `/suporte#token=...` (`suporte/EntradaSuportePage`) troca o convite gerado no admin pela sessão de suporte, com ou sem login anterior; o token sai do endereço na hora. Na sessão de suporte (`usuario.suporte`), o assistente inicial não abre sozinho.
- Módulos da área logada são **lazy-loaded** (`const OrcamentosPage = lazy(() => import("./orcamentos/OrcamentosPage"))`) dentro de um `Suspense`.
- Funcionalidade fora do plano: a tela mostra o bloqueio com o convite de upgrade (a API devolve 403 com a `funcionalidade`); o menu esconde o que o plano não tem.
- Rotas e parâmetros de URL em pt-BR, `kebab-case` (`/orcamentos/:orcamentoId/editar`). Nada de dado pessoal na URL.

## Padrão de Módulo

```
home/orcamentos/
├── OrcamentosPage.tsx        # roteamento interno do módulo (lista, novo, detalhe, edição)
├── ListaOrcamentos.tsx       # listagem com filtros e paginação
├── FormularioOrcamento.tsx   # campos da criação e da edição, com rascunho no navegador
├── NovoOrcamento.tsx         # criação: valores padrão da empresa
├── EditarOrcamento.tsx       # edição: parte da versão atual e gera a próxima
├── DetalhesOrcamento.tsx     # visualização e PDF
└── OrcamentosUtils.ts        # valores padrão do formulário, conversão payload ↔ formulário, textos de estado vazio
```

`<Modulo>Utils.ts` concentra o que é específico da tela (como o `<Entidade>Utils.js` da efct). Validação **não** fica aqui: é o schema do `@fechadin/shared`. O que servir a mais de um módulo sobe para `utils/` ou `components/`.

Os formulários de dados da empresa são os passos do assistente com `emAjustes`: campo novo entra uma vez e vale nas duas telas.

`/orcamentos/novo?cliente=<id>` abre o formulário com os dados do cadastro e um rascunho próprio daquele cliente.

## Padrão de Formulário (React Hook Form + Zod)

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { type DadosCliente, esquemaCliente } from "@fechadin/shared";
import { useForm } from "react-hook-form";

export default function FormularioCliente({ cliente }: { cliente?: Cliente }) {
    const salvarCliente = useSalvarCliente(cliente?.id);

    const formulario = useForm<DadosCliente>({
        resolver: zodResolver(esquemaCliente),
        defaultValues: ClientesUtils.valoresIniciais(cliente),
    });

    const enviar = formulario.handleSubmit(async (dados) => {
        await salvarCliente.mutateAsync(dados);

        alertaSucesso("Cliente salvo.");
    });

    return (
        <form onSubmit={enviar}>
            <CampoTexto controle={formulario.control} nome="nome" rotulo="Nome" />
            <Botao tipo="submit" carregando={formulario.formState.isSubmitting}>
                Salvar
            </Botao>
        </form>
    );
}
```

- **O schema é o do `@fechadin/shared`**, o mesmo que o backend valida. Obrigatoriedade, formatos e mensagens vêm dele; o asterisco do rótulo é derivado do schema.
- Erros de validação ficam **no campo**; erro da API que é de campo (422) também volta para o campo quando der para identificar, senão vai para `alertaErroApi`.
- Botão de enviar desabilitado/carregando durante o envio (`isSubmitting`).
- Máscaras (moeda, CPF/CNPJ, telefone) são só de exibição; o valor no formulário já é o que a API espera (centavos, só dígitos).

## Estados da Tela

Toda tela que busca dado trata os quatro estados: carregando, erro (com "Tentar novamente"), vazio (texto do estado vazio no `<Modulo>Utils.ts`) e com dados. Os textos e o visual dos estados vêm do `DESIGN.md`. O `HomePage` já centraliza e limita a largura do conteúdo: a página só define largura própria quando precisa de uma coluna mais estreita.

## Rota Pública do Orçamento (`publico/`)

Sem sessão e sem o shell; mostra o conteúdo da versão em folhas próprias para o celular (canvas "Link público"), com a cor e o logo da empresa; o documento de `@fechadin/templates-orcamento` fica no "Baixar PDF". Tem os botões Aprovar e Pedir alteração e, na aprovação, pede o nome. `noindex`, nenhum dado pessoal na URL, e aviso de "este orçamento foi atualizado" quando o token for de uma versão antiga.

- A cor da empresa entra pelas variáveis `--cor-marca` e `--cor-sobre-marca`, definidas na raiz da página. O tema é sempre claro (script do `index.html`).
- Usa a instância `apiPublica`, sem cookie. Sem sessão não há tempo real: a query se renova sozinha para as URLs do PDF e do logo não vencerem.
- `#previa` no fim do link abre a página para a própria empresa, sem registrar visita e com os botões desligados.
