# DEC-CATALOGO-202 — Titulos dos grupos de lanches

Fonte: solicitacao explicita do usuario na conversa local de 2026-10-03: “assim como para diferenciar pizzas salgadas de doces, tambem identifique com titulo os lanches tradicionais e artesanais. compreendeu?”.

## Evidencias locais

- src/pages/catalog/page.tsx, PizzaFlavorSection e PizzaSectionHeading: os grupos Salgadas e Doces usam titulo h2 com linha horizontal neutra, tipografia catalog-text-body, espacamento space-y-2 interno e space-y-4 entre grupos.
- convex/catalog/alvoradaCatalogData.ts, simpleProducts: LAN-001 a LAN-016 pertencem a Tradicionais; ART-001 a ART-008 pertencem a Hamburgueres Artesanais. Os documentKey persistidos usam o prefixo CATALOG-ALVORADA:PRODUCT:.
- src/pages/catalog/page.tsx, catalogCategorySlots: a aba Lanches possui key lanches. CategoryProducts atualmente mistura os dois grupos e prioriza destaques.

## Escopo aprovado

Somente na aba Lanches, exibir Lanches tradicionais e Lanches artesanais acima dos respectivos produtos, nessa ordem. Reutilizar o mesmo componente de titulo das pizzas, sem variante visual. Classificar os produtos documentais pelos grupos LAN e ART verificados. Manter os destaques antes dos demais dentro de cada grupo, preservando a ordem recebida. Omitir grupos vazios; produtos sem identificacao conhecida continuam acessiveis sem classificacao inventada. Destaques, busca, outras categorias, fotos, receitas, precos, montagem e Sacola preservam seu comportamento. Nao alterar backend ou schema.
