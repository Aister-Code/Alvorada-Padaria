# DEC-CATALOGO-195 — Fonte de aprovação

Conversa local de 2026-10-03, após avaliação da montagem da Pizza com 2 sabores.

O usuário apresentou o screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-d501bf2b-6ef5-450c-934e-39d002be1279.jpg`: Tradicional na primeira metade e Moda Alvorada na segunda, ambas confirmadas, sem composição e sem retiradas visíveis antes de Incluir.

A avaliação local confirmou que a lista de sabores mostra a descrição, os controles de retirada aparecem durante a personalização, mas o cartão confirmado de PizzaDoubleFlavorSection omite ambos. O mesmo componente é usado na montagem e na edição. As escolhas continuam preservadas.

Recomendação apresentada: “mostrar a composição e as retiradas selecionadas dentro de cada metade confirmada, mantendo uma ação para alterar”. A avaliação também recomendou mostrar os adicionais pelo nome no resumo da respectiva metade.

Após esclarecer que a correção deve ocorrer na própria montagem, o usuário aprovou: “entendi, entao ajuste por gentileza em todos os elegiveis e informe quais foram ajustados apos finalziar”.

Escopo aprovado: usar a descrição cadastrada e as escolhas reais de cada metade nos cartões confirmados compartilhados de montagem/edição, para todos os sabores; manter a ação Trocar, os controles originais, os preços e o payload. Mostrar também a composição na personalização ativa da metade, sem inventar ingredientes nem opções. Retiradas e adicionais só aparecem no resumo quando selecionados, preservando o estado vazio implícito da DEC-CATALOGO-159. Pizzas de um sabor e produtos comuns já mostram descrição e controles; preservá-los.

Evidências locais: src/pages/catalog/_components/PizzaBuilder.tsx, funções PizzaDoubleCustomizationSheet, PizzaDoubleFlavorSection e PizzaDoubleHalfOptionsSection; decisões DEC-CATALOGO-092, DEC-CATALOGO-121 e DEC-CATALOGO-144 em pizza.yaml. Auditoria visual da montagem antes da correção: C:/Users/aiste/AppData/Local/Temp/alvorada-auditoria-montagem.png.
