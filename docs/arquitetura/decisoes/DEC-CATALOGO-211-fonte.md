# DEC-CATALOGO-211 — Abas de Padaria e Pizzas por período

Status: aprovado na conversa local de 2026-10-03.

## Fonte e autorização

O usuário solicitou Padaria na primeira linha pela manhã e Pizzas na segunda; à noite, Pizzas na primeira linha e Padaria na segunda. A mensagem inicial continha duas posições diferentes para Lanches à noite, resolvidas com a tabela abaixo.

Tabela apresentada para confirmação:

| Período | Primeira linha | Segunda linha |
| --- | --- | --- |
| Manhã | Destaques → Padaria → Lanches → Bebidas | Pizzas e demais categorias |
| Noite | Destaques → Lanches → Pizzas → Bebidas | Padaria e demais categorias |

Também foi perguntado se a tarde manteria a organização da manhã.

Confirmação do usuário: "isso, da forma que vc mostrou na tabela e o correto, eu jah estou bem cansado do dia inteiro aqui trabalhando, desculpoa".

## Comportamento autorizado

- Manhã e tarde usam o período diurno já aprovado, inicialmente 06:00–18:00: Destaques, Padaria, Lanches, Bebidas. Segunda linha: Pizzas, Porções, Caldos, Conveniência.
- Noite, inicialmente 18:00–06:00: Destaques, Lanches, Pizzas, Bebidas. Segunda linha: Padaria, Porções, Caldos, Conveniência.
- Reutilizar as mesmas categorias e os controles canônicos, com quatro categorias principais e expansor da segunda linha. Não duplicar ou excluir categorias.
- Usar o período congelado na abertura e os horários configuráveis do gerente de DEC-CATALOGO-210. Preservar seleção, busca e a organização dos produtos aprovada naquela decisão.
- Esta decisão substitui somente a exigência de abas fixas de DEC-CATALOGO-210. Os demais comportamentos continuam aprovados.

## Evidência e validação

- `src/pages/catalog/page.tsx`: `catalogCategorySlots`, `orderedCategorySlots`, `primaryCategorySlots`, `secondaryCategorySlots` e `catalogSession` existentes.
- Linha de base anterior: `%TEMP%/alvorada-categories-dec211-before-contract.json`; cópias da página e contrato em `%TEMP%/dec211-before-page*`.
- Validar as duas linhas em desktop e mobile nos dois períodos, contratos do catálogo, build e `npm run guard:all`. Sem staging, commit ou push.
