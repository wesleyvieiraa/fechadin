# Components - Design System

Componentes reutilizáveis da plataforma. O visual segue o `frontend/DESIGN.md`. Este arquivo define como os componentes são feitos e deve listar cada componente criado.

## Regra de Componentização

- Antes de criar, procure aqui e no `DESIGN.md`. Se algo parecido existe, estenda com uma prop em vez de duplicar.
- Componente usado em **uma** tela fica na pasta do módulo (`pages/home/<modulo>/`); quando um segundo módulo precisar, sobe para `components/`.
- O que renderiza o orçamento em si (layouts, itens, totais) **não** fica aqui: é do `@fechadin/templates-orcamento`, para o preview e o PDF serem o mesmo componente.

## Componentes Disponíveis

| Componente            | Uso                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `Logotipo`            | Logo da marca. `invertido` para fundo escuro, `somenteSimbolo` para espaço pequeno                                             |
| `Botao`               | `variante`: `principal`, `dinheiro`, `secundario`, `perigo`, `texto`; `carregando`                                             |
| `LinkBotao`           | Link com a aparência do `Botao`: `para` (rota) ou `urlExterna` (nova aba); `aoClicar` roda junto                               |
| `Carimbo`             | Status em forma de carimbo; recebe `rotulo` e `variante` de `utils/Types.ts`                                                   |
| `CampoTexto`          | Campo do React Hook Form (`controle` + `nome`), com exibir senha; `formatar` aplica máscara; `ocupado` mostra o giro no canto  |
| `CampoNumero`         | Número inteiro ou moeda (centavos); guarda `null` com o campo vazio                                                            |
| `CampoPercentual`     | Percentual com até 2 casas; guarda `null` com o campo vazio                                                                    |
| `CampoSelecao`        | Lista nativa; `opcoes` com `valor` e `rotulo`, `textoVazio` para a opção sem escolha                                           |
| `Alternativas`        | Escolha única em cartões: `rotulo`, `alternativas` (`valor`, `rotulo`, `apoio`, `Icone`, `lateral`), `escolhida`, `empilhadas` |
| `PixCopiaCola`        | QR Code, código com botão de copiar e o texto de espera (`children`)                                                           |
| `CampoTextoLongo`     | Texto com várias linhas                                                                                                        |
| `CampoCodigo`         | Código de 6 dígitos, um quadrado por dígito                                                                                    |
| `CampoCor`            | Cores prontas, cor do logo e seletor livre; `rotulo`, `cores`, `rotuloSemCor` (opção que guarda `null`), `disabled`            |
| `CampoLogo`           | Envia e tira o logo na hora; `aoMudar` recebe a cor sugerida                                                                   |
| `BotaoTema`           | Alterna tema claro e escuro (`utils/tema.ts`)                                                                                  |
| `BotaoInstalar`       | Instala o PWA; só o ícone no celular. Some sem ter o que instalar; `ModalInstalar` traz os passos do iPhone e do Safari        |
| `Aviso`               | Mensagem em bloco; `variante`: `neutro`, `sucesso`, `alerta`, `erro`                                                           |
| `Carregando`          | Espera de página                                                                                                               |
| `ErroCarregamento`    | Cartão de falha ao buscar dados, com "Tentar novamente"; `titulo` e `mensagem` opcionais                                       |
| `LinkVoltar`          | Seta para a tela anterior (`para`, `rotulo`)                                                                                   |
| `TopoPagina`          | Cabeçalho da tela interna: voltar, título e ação                                                                               |
| `Folha`               | Seção com cabeçalho separado por picote; `ordem` escalona a entrada                                                            |
| `BarraAcoes`          | Ação principal da página; no celular fica presa à base                                                                         |
| `ValorVivo`           | Valor que muda no lugar, com a troca animada                                                                                   |
| `CampoBusca`          | Busca de lista, com a lupa (`rotulo`, `placeholder`, `valor`, `aoMudar`)                                                       |
| `Paginacao`           | Anterior e próxima; some quando há uma página só                                                                               |
| `Modal`               | Diálogo com `titulo` e `rodape`; sobe da base no celular. `data-foco-inicial` marca quem recebe o foco                         |
| `TabelaOrcamentos`    | Orçamentos em tabela no computador e em cartões (`CartaoOrcamento`) no celular; `semCliente` esconde o nome                    |
| `EsqueletoOrcamentos` | Espera de lista, no formato da `TabelaOrcamentos`; `linhas` e `texto`                                                          |
| `TalaoVazio`          | Ilustração do estado vazio                                                                                                     |
| `AvisoNovaVersao`     | Registra o service worker e oferece "Atualizar" quando sai uma versão nova; só no `App`, fora do link público                  |

O `frontend-admin` também tem tabela e cartões (lista em `frontend-admin/CLAUDE.md`). Parta deles ao criar o equivalente aqui.

Componentes esperados para a fase 1 (criar conforme o design): botões, campos de formulário integrados ao React Hook Form (texto, moeda, telefone, documento, select, upload), tabela com paginação, tag de status, modal de confirmação, estados de carregando/erro/vazio, cartão de métrica (painel), shell (menu lateral, cabeçalho), aviso de bloqueio por plano.

## Convenções

- Um componente por arquivo, `PascalCase.tsx`, `export default function`. Estilo em `styles/<Componente>.module.css` (ver `styles/CLAUDE.md`).
- **Props tipadas** com um `type Props<Componente>` no próprio arquivo; nomes em pt-BR e `camelCase` (`rotulo`, `textoApoio`, `aoConfirmar`, `carregando`, `desabilitado`). Callbacks começam com `ao` (`aoFechar`, `aoSelecionar`).
- Campos de formulário recebem `controle` + `nome` do React Hook Form e mostram o erro do campo sozinhos; o asterisco sai do schema.
- Elemento clicável nasce com hover, foco e pressionado, usando os tokens de duração (ver "Interação e Movimento" no `DESIGN.md`).
- Acessibilidade: `label` ligado ao campo, foco visível, botões com texto ou `aria-label`, contraste dos tokens.
- Sem estado de dado da API dentro de componente genérico: ele recebe dados por props; quem busca é a página (via `queries/`).
- Componente novo entra na tabela acima no mesmo PR.

## Estrutura Mínima

```tsx
import styles from "../styles/TagStatus.module.css";

type PropsTagStatus = {
    rotulo: string;
    variante: "neutro" | "sucesso" | "alerta" | "erro";
};

export default function TagStatus({ rotulo, variante }: PropsTagStatus) {
    return <span className={`${styles.tag} ${styles[variante]}`}>{rotulo}</span>;
}
```
