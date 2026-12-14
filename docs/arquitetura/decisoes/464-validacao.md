# DEC-CATALOGO-464 — validação

Decisões usadas: DEC-CATALOGO-464, DEC-CATALOGO-463, DEC-CATALOGO-341, DEC-CATALOGO-319, DEC-CATALOGO-261.

## Correção

CatalogActionBar permite reorganizar os grupos de quantidade e ação quando o espaço disponível não comporta ambos. A ação respeita sua largura mínima de conteúdo; a tipografia canônica de valores de ação usa whitespace-nowrap, preservando fonte, valores completos e formatação existente. PizzaBuilder e ProductSheet mantêm o grupo de ação com largura mínima de conteúdo. Ajuda permanece no grupo da ação como botão independente. Não houve alteração de regras ou dados comerciais.

## Elegíveis conferidos

- Pizza simples e de dois sabores: inclusão e edição.
- Demais produtos, bebidas e peso: inclusão e edição pela ficha compartilhada.
- Solicitações de alteração de pizza simples, dois sabores e produto; cobre os chamadores de encomendas e alterações/trocas que reutilizam as mesmas fichas.
- Catálogo público, PDV e mesas usam os mesmos componentes.
- Sacola/checkout usa CatalogActionBar; dock de pizza usa o mesmo valor monetário canônico.

## Resultados

81 testes aprovados em 9 arquivos, com relatórios finais deduplicados em 464-auditoria.json. TypeScript e ESLint aprovados, sem erros ou avisos nestes arquivos. npm run guard:all executado ao encerrar.

- src/pages/catalog/_components/CatalogActionBar.test.tsx: 7 aprovados.
- src/pages/catalog/_components/CatalogFooterHelp.test.tsx: 2 aprovados.
- src/pages/catalog/_components/CatalogItemActions.test.tsx: 6 aprovados.
- src/pages/catalog/_components/OperationalItemEditor.test.tsx: 10 aprovados.
- src/pages/catalog/_components/OperationalSaleEntry.test.tsx: 31 aprovados.
- src/pages/catalog/_components/OrderConfiguredItemEditor.test.tsx: 10 aprovados.
- src/pages/catalog/_components/PizzaBuilder.test.tsx: 6 aprovados.
- src/pages/catalog/_components/ProductSheet.test.tsx: 6 aprovados.
- src/pages/catalog/_components/ProductSheet.weight.test.tsx: 3 aprovados.

15 cenários visuais conferidos no navegador: 320/360/390 px e desktop, temas claro/escuro, leitura normal/ampliada, aviso superior e valores maiores. Todos os valores monetários ocupam uma única linha e cabem no botão. Ajuda independente em todos os cenários; controles com área de toque mínima de 44 px.

- 01-double-320-large-night: 320 px; R$ 50,00; íntegro e sem sobreposição.
- 02-single-320-large-night: 320 px; R$ 50,00; íntegro e sem sobreposição.
- 03-product-320-large-day: 320 px; R$ 18,00; íntegro e sem sobreposição.
- 04-drink-320-normal-day: 320 px; R$ 12,00; íntegro e sem sobreposição.
- 05-weight-320-large-night: 320 px; R$ 0,25; íntegro e sem sobreposição.
- 06-edit-double-320-large-night: 320 px; R$ 100,00; íntegro e sem sobreposição.
- 07-edit-single-360-normal-day: 360 px; R$ 100,00; íntegro e sem sobreposição.
- 08-edit-product-390-large-night: 390 px; R$ 18,00; íntegro e sem sobreposição.
- 09-request-double-320-large-night: 320 px; R$ 1250,00; íntegro e sem sobreposição.
- 10-request-product-320-large-day: 320 px; R$ 9000,00; íntegro e sem sobreposição.
- 11-double-360-normal-day: 360 px; R$ 50,00; íntegro e sem sobreposição.
- 12-double-390-large-night: 390 px; R$ 50,00; íntegro e sem sobreposição.
- 13-checkout-320-large-night: 320 px; ação de checkout sem preço; íntegro e sem sobreposição.
- 14-double-desktop: 1280 px; R$ 50,00; íntegro e sem sobreposição.
- 15-request-single-320-large-night: 320 px; R$ 1250,00; íntegro e sem sobreposição.

## Evidências

Antes: [464-antes.png](464-antes.png). Fonte da aprovação: [DEC-CATALOGO-464-fonte.md](DEC-CATALOGO-464-fonte.md). Capturas e medições: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa464. Prévia: http://127.0.0.1:5196/.codex/qa/464-mobile.html?demo=double&width=320&theme=night&scale=large.

A prévia usa fichas reais com registros locais e callbacks em memória; gravações externas bloqueadas. O serviço HTTPS existente foi preservado; o preview desta conferência usa somente loopback, sem alterar DNS ou certificados. Linha de base registrada antes das alterações: 2067 entradas preexistentes. Arquivos protegidos e staging preservados; sem commit ou push.
