# DEC455 — Busca e apresentação contextual de pizza

Decisão aplicada: DEC-CATALOGO-455. Preservadas DEC-CATALOGO-446, DEC-CATALOGO-453 e DEC-CATALOGO-454.

## Resultado

- `catalogPizzaProducts` compartilha o nome de apresentação. Pizzas identificadas pelo resolvedor canônico recebem o prefixo Pizza fora da categoria; nomes que já contêm a palavra não a repetem. A função não modifica o objeto do produto.
- `OperationalSaleEntry`, usado pelo PDV e pelas mesas, encontra o produto pelo nome contextual com o mesmo normalizador e aproximador existentes. `pizza`, `tradicional`, `pizza tradicional`, aproximação do sabor e código documental foram conferidos. Enter também reconhece o nome completo. Consulta e seleção não lançam itens.
- A ficha canônica `PizzaBuilder` recebe contexto explícito: títulos operacionais completos na inclusão e nos editores equivalentes; contexto público de categoria preserva o título curto. As escolhas, payload de inclusão/edição e nomes comerciais de pizzas montadas permanecem inalterados.
- O seletor compartilhado de alterações/trocas também mostra o prefixo na seleção geral e conserva o sabor curto com a categoria selecionada. Produtos comuns preservam sua apresentação anterior. `ProductCard` reutiliza a mesma função de apresentação em Destaques, conservando o contexto de categoria.
- Preview `/.codex/qa/455-mobile.html?frame=day`: componentes reais do PDV e Mesa 12; alternância dia/noite; snapshot público protegido da DEC453; operações locais em memória e gravações externas bloqueadas. Os previews anteriores permanecem intactos.

## Validações

Evidências externas: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa455-implementation/`.

- `before.json`, `previous-task.yaml`, `previous-baseline.json` e `originals/`: estado anterior preservado antes das alterações; contrato DEC455 e captura oficial registrados antes das mudanças funcionais.
- `tests.log`: primeira rodada, incluindo os contratos de catálogo e pizza. As novas expectativas de espaço no nome acessível foram corrigidas para respeitar a concatenação dos spans no ambiente de teste. Dois workers não iniciaram, e uma edição de duas metades excedeu o timeout; esses testes foram repetidos com um worker e limite de 15 segundos.
- `tests-final.log`: inclusão, edição operacional e edição de pedido aprovadas; 20 dos 24 testes do seletor aprovados. As duas novas expectativas de papel do seletor de categoria foram corrigidas para `button`, conforme o componente real.
- `tests-picker-final.log`: quatro casos DEC455 do seletor e cartão público aprovados, dia/noite. Somando as rodadas finais: 126 casos distintos de helpers, lançamento, seletor, edição, PizzaBuilder e contrato de pizza aprovados.
- `types-final.log`, `lint.log`, `lint-final.log`, `format.log` e `format-final.log`: TypeScript, ESLint e formatação dos arquivos alterados.
- Navegador: `pizza` encontra os sabores no PDV. Ficha exibe Pizza Tradicional de dia; busca e ficha da Mesa 12 conferidas à noite. Foto real carregada, quantidade 01 em 22 px/peso 700, preço da média R$ 50,00 e largura 319 px sem overflow. Na categoria pública Pizzas, cartão e ficha mostram Tradicional, sem gravação de pedido.
- Screenshots: `busca-pizza-dia.png`, `pdv-pizza-tradicional-dia.png`, `mesa-busca-noite.png`, `mesa-pizza-tradicional-noite.png`, `categoria-pizzas-tradicional.png`.
- `guard.log`: resultado da execução obrigatória de `npm run guard:all`. `final-scope.json`: auditoria de alterações desta tarefa, protegidos, staging, branch e HEAD.

## Limitação anterior preservada

`src/pages/catalog/page.contract.test.tsx` apresenta três falhas anteriores relativas à fonte de botões de voltar/fechar: `standardizes explicit close buttons across header contextual surfaces`, `keeps promotions as a nested surface with back and close actions` e `keeps the canonical contextual back aligned with a softened olive identity`. Os 66 demais casos desse arquivo passaram. As expectativas antigas exigem classes locais que os controles já substituíram pela apresentação canônica compartilhada. `preexisting-contract-evidence.json` comprova que ambos os controles têm o mesmo hash da linha de base e que o arquivo de testes permanece idêntico ao anterior. Nenhum desses controles ou expectativas foi modificado para ocultar as falhas.

Sem alterações no banco, backend, cadastro ou histórico real; sem staging, commit ou push.
