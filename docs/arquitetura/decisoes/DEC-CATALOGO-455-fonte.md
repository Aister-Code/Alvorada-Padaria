# DEC-CATALOGO-455 — Busca e nome contextual de pizza

Aprovação humana nesta conversa em 25/10/2026:

> Aprovado, registre a decisão e corrija a busca por pizza, mostrando Pizza Tradicional no PDV e nas mesas e apenas Tradicional na categoria Pizzas, dia e noite. Preserve o cadastro e o histórico e atualize o preview mobile.

## Comportamento aprovado

1. Na busca geral do PDV e das mesas, pizzas devem ser encontradas pelo tipo e pelo sabor: `pizza`, `tradicional` e `pizza tradicional`. Preservar busca por código, sem acentos e aproximação de nomes já existente.
2. Exibir `Pizza Tradicional` no lançamento e na ficha operacional, incluindo os editores canônicos equivalentes. Na categoria Pizzas selecionada, conservar `Tradicional`. Aplicar a mesma regra aos demais sabores elegíveis, sem repetir a palavra Pizza quando o nome já a contém.
3. Reutilizar a identificação canônica de pizza e a ficha compartilhada. A apresentação contextual não renomeia o produto, não modifica sua identidade, opções, preços, cadastro, dados de pedidos ou histórico. Os nomes comerciais de pizzas montadas já existentes permanecem intactos.
4. Preservar fotos da DEC-CATALOGO-453, quantidade da DEC-CATALOGO-454, controles, escala, fluxo de lançamento da DEC-CATALOGO-446 e modos dia/noite.
5. Preview com componentes reais e catálogo público já capturado; operações demonstrativas em memória e gravações externas bloqueadas.

## Evidências locais verificáveis

- `src/pages/catalog/_components/OperationalSaleEntry.tsx`: a busca anterior compara apenas nome e identificadores. O produto PIZ-S-001 possui nome `Tradicional`, portanto a busca `pizza` não o encontra.
- `.codex/qa/453-catalog.json`: snapshot público protegido contém o produto Tradicional, suas opções e configuração; serve como fixture sem alterar o cadastro.
- `src/pages/catalog/_components/catalogPizzaProducts.ts`: identificação canônica e construção das escolhas de sabores, preservadas nesta tarefa.
- `src/pages/catalog/page.tsx`, `ProductCard`: já diferencia o nome de pizza em Destaques e em categoria. Compartilhar a regra de apresentação sem criar outra variante visual.
- `src/pages/catalog/_components/PizzaBuilder.tsx`, `PizzaSingleProductHero`: título da ficha atualmente usa `flavor.name` diretamente. O contexto operacional deve alterar somente o título exibido, sem modificar `flavor.name` ou payload de inclusão/edição.
- Diagnóstico anterior nesta conversa: no preview 454, `pizza` retornou apenas Pastel frito - Pizza e Pão pizza; `tradicional` encontrou o sabor. A foto e a quantidade 01 em 22 px já estavam presentes na tela carregada, independentemente do print anterior.

## Limites

Sem migração, alteração de banco/schema/backend, renomeação de registros históricos, novos CTAs ou mudanças de layout. Categoria pública Pizzas conserva a apresentação curta. A disponibilidade do celular real não é inferida a partir do preview isolado.
