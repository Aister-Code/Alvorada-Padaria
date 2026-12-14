# DEC-CATALOGO-192 — Fonte de aprovação

Conversa local de 2026-10-03. Screenshot verificável: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-55c07012-61c3-4df5-9c55-b74bf99127e0.jpg. A Sacola mostra Alvorada Burguer sem composição e sem Ver detalhes.

O usuário solicitou avaliar o conteúdo ausente e os demais elegíveis. A avaliação identificou que a Sacola só permite detalhes quando há personalizações e não renderiza a descrição original. No catálogo local, as composições úteis estão nos 24 lanches, 14 sabores de pizza, Porção Mista e Batata Frita c/ Cheddar e Bacon. Descrições que apenas repetem o nome e alternativas genéricas de sucos não devem criar detalhes redundantes ou sugerir opções não escolhidas.

Proposta aprovada: oferecer Ver detalhes quando houver composição útil; mostrar composição original, adicionais, retiradas e observação separados; identificar a composição de cada metade nas pizzas de dois sabores; manter o card compacto e não contar ingredientes originais como personalizações. Preservar a opção principal escolhida de sucos, caldos e bebidas. Não inventar ingredientes ausentes da fonte.

O usuário respondeu “entendi, implemente”. Após solicitar registrar DEC-CATALOGO-192 e atualizar o contrato para executar a correção, o usuário confirmou “sim, aceito”.

Referências locais: DEC-CATALOGO-146 em docs/arquitetura/decisoes/pizza.yaml; descrição dos produtos em convex/catalog/alvoradaCatalogData.ts; seleções e snapshots de sabores em src/pages/catalog/_components/PizzaBuilder.tsx; revisão da Sacola em src/pages/catalog/page.tsx.

Limites: apenas conferência visual da Sacola; sem alterações de preço, opções, regras comerciais, backend, schema ou processo de checkout.
