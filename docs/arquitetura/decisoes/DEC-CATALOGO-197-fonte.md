# DEC-CATALOGO-197 — Fonte de aprovação

Conversa local de 2026-10-03.

O usuário propôs: “quando as pizzas estiverem nos destaques elas precisarao ter o nome pizza escrito, pois na tela do menu das pizzas nao ha necessidade”.

A recomendação apresentada foi uma regra de exibição por contexto: Pizza Calabresa nos Destaques; Calabresa na categoria Pizzas e na escolha das metades. Usar a identificação existente de produto pizza para acrescentar o prefixo nos Destaques, sem alterar o nome cadastrado nem duplicar um prefixo que já exista. Aplicar automaticamente a todos os sabores destacados, inclusive novos cadastros.

O usuário aprovou: “excelente, implemente”.

Escopo: somente títulos e nomes acessíveis dos cards de pizzas nos Destaques. Reutilizar isPizzaProduct, getCatalogCardName e CatalogSingleLineProductName. Preservar o nome de exibição gerencial, acrescentando Pizza somente quando ainda não houver esse prefixo. Preservar nomes dos demais produtos, categoria Pizzas, montagem, metades, Sacola, preços, regras, payload, backend e cadastro.

Evidências locais: src/pages/catalog/page.tsx, FeaturedProducts e ProductCard exibem o mesmo nome usado nos contextos genéricos; PizzaFlavorCatalogCard usa o nome do sabor em sua categoria. A identificação isPizzaProduct já reconhece tipo gerencial, configuração e chave de produto.
