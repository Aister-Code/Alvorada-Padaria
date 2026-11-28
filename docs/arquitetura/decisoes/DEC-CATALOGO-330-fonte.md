# DEC-CATALOGO-330 — cabeçalho Delivery e altura útil operacional

Status: approved_later. Aprovação literal em 10/10/2026: “implemetne, comunique cada passo para que nao haja esquecimento ou qq variacao do que extritamente precisa ser ajustado”.

## Pedido, evidência e proposta aprovada

O usuário apontou título Delivery quebrado, CTA Aceitar pedido cortado e margens aparentes diferentes dos filtros. Screenshot: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-9533997d-1d4c-40d8-a46a-3ad031bd8b32.jpg`.

Proposta apresentada antes da aprovação, preservada em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa330/proposta-330.md`:

1. Garantir Delivery em uma linha sem reduzir a fonte. No mobile, Ver cardápio passa a ícone de abrir com identificação acessível e a mesma ação; livro de compartilhamento permanece. Desktop conserva texto.
2. Alinhar visualmente o cabeçalho à régua de Recebidos/Aceitos, preservando o back canônico, dimensão e alvo de toque.
3. Corrigir altura útil considerando a faixa administrativa e respiro inferior seguro. Aceitar pedido permanece em fluxo após a conferência, completo e alcançável pela rolagem. Não criar novo rodapé.
4. Conferir temas dia/noite, fontes P/M/G, telas estreitas e presença/ausência do aviso. Aplicar somente ajuste necessário a cada elegível.

## Elegíveis aprovados

Delivery e suas visões/detalhes; Entregador/expedição; PDV; Caixa mobile/desktop; Produção; Separação/conferência; Balcão/mesas; WhatsApp manual; Centro de Operações/Agenda; Acompanhamento; Estoque; Lista de preços; Clientes; Usuários/permissões; Central Administrativa/Pendências por área. Clientes, Usuários e Central recebem somente ajuste do cabeçalho comum; Central mantém sua própria altura de overlay.

## Fontes locais e limites de implementação

- `src/App.tsx:114-120`: aviso em fluxo normal antes das rotas. `AdministrativeNotice.tsx:31-35` confirma a faixa; telas operacionais com altura inteira excedem o espaço visível quando ela aparece.
- `OperationalPageHeader.tsx:30-49`: título flexível com break-words e ações sem encolhimento. `catalog-reception/page.tsx:30-45` acrescenta texto Ver cardápio; filtros usam a mesma régua px-3.
- `HeaderSurfaceBackButton.tsx:16-39`: alvo de 44 px, círculo visual de 34 px. Reutilizar o componente, ajustar somente posição óptica no cabeçalho comum.
- `CatalogAcceptance.tsx:118-127`: CTA em fluxo normal. Este arquivo, regras, copy e mutações ficam protegidos.
- `OperationalDock.tsx:136-143`: reserva soma o deslocamento superior da página. Ao corrigir altura útil, eliminar exclusivamente essa compensação duplicada; manter altura real do nav, mínimo existente, posição fixa, conteúdo e expansão da DEC-328.
- `CatalogReadingSurface`, `OperationalReadingSurface`, login, cardápio público e diálogos genéricos não recebem alterações. Medição e variável CSS locais ao contêiner de rotas; somente roots operacionais identificados consomem a altura útil.
- Padrão: `docs/padroes/RondonIA-Visual-Language.md` RVL-025/032/033; compartilhamento da DEC-CATALOGO-311 e dock da DEC-CATALOGO-328 preservados.

Contrato e baseline registrados antes dos edits funcionais. Não alterar credenciais, usuários, dados, backend, permissões, textos de pedido, menus, cores ou processo de aceite. Sem staging, commit, push ou publicação. Nenhum pedido real será aceito na validação; testes usam banco isolado. Testes, lint, TypeScript, build e guard:all obrigatórios. Evidências e limites finais em `330-validacao.md`.
