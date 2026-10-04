# DEC-CATALOGO-209 — Tonalidade uniforme das descrições internas

Status: aprovado na conversa local em 2026-10-03.

## Solicitação e aprovação verificáveis

O usuário solicitou: "a tonalidade das letras de descricao dos produtos ficassem uniformes em todos os elegiveis e fosse um pouco mais forte do que da tela de menu principal, mas que nao competisse com o titulo do produto" e pediu a enumeração para confirmar o escopo.

Foi proposto reutilizar o tom canônico `#4F534A`, com `#D8D1C5` no modo escuro, apenas nas descrições internas. Tamanhos, pesos, espaçamentos, limites de linhas e títulos permanecem como estão; as descrições dos cartões do menu principal conservam a tonalidade atual.

Aprovação explícita do usuário: "é issso mesmo, implemente e conforme for concluindo de acordo com a enumeracao vc vai confirmando aqui no chat, pra nao esquecermos de nada, tudo bem?"

## Enumeração aprovada

1. Ficha/montagem dos produtos: lanches tradicionais e artesanais, porções, caldos, sucos, refrigerantes, água e cervejas.
2. Pizza de um sabor: descrição abaixo do título na montagem.
3. Listas de escolher/trocar sabores de pizza, de um e dois sabores.
4. Cartão do sabor selecionado durante a montagem.
5. Descrição da primeira metade.
6. Descrição da segunda metade.
7. Sacola: composição original dos produtos e das pizzas de um sabor em Ver detalhes.
8. Sacola: composição original de cada metade das pizzas de dois sabores.
9. Edição pela Sacola: descrições nas mesmas telas de ajuste do item.

## Evidências locais anteriores à alteração

- `src/pages/catalog/_components/CatalogChoicePrimitives.tsx`: `CatalogChoiceSupport` já usa `text-[#4f534a] dark:text-[#d8d1c5]`; a cor será extraída para uma constante canônica reutilizável, sem mudar sua tipografia.
- `src/pages/catalog/_components/ProductSheet.tsx`: descrição abaixo de `product.name` usa `text-muted-foreground`.
- `src/pages/catalog/_components/PizzaBuilder.tsx`: `PizzaSingleProductHero` usa `#5f6258` / `#ddd5c8`; `FlavorStep` usa `#667078` / muted. As descrições em `PizzaDoubleFlavorSection` e nos cartões de sabor selecionado já passam por `CatalogChoiceSupport`.
- `src/pages/catalog/page.tsx`: composição de `part.description` e `section.description` na Sacola usa `#626a61` / muted. Os cartões do menu principal usam `#4f5b68` / muted e ficam preservados.
- As cópias anteriores dos quatro arquivos estão em `%TEMP%/dec209-before-*.tsx`; a linha de base anterior ao contrato está em `%TEMP%/alvorada-description-dec209-before-contract.json`.

## Limites

Somente a cor das descrições/composições originais muda. Preservar copy, fotografias, receitas, preços, retiradas, adicionais, observações, componentes, pesos, tamanhos, layout, backend e schema. Manter a faixa de promoção com o X conforme a decisão mais recente do usuário. Não executar staging, commit ou push.
