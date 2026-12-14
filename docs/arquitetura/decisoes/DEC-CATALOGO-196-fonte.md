# DEC-CATALOGO-196 — Fonte de aprovação

Conversa local de 2026-10-03, após a correção da montagem registrada na DEC-CATALOGO-195.

O usuário propôs: “creio que as retiradas e adicionais podem estar na sequencia de cada metade na sacola, assim facilita a leitura e identificacao”.

A recomendação apresentada para Ver detalhes foi: tamanho e borda da pizza inteira; primeira metade com composição original, retiradas e adicionais; segunda metade com composição original, retiradas e adicionais; adicionais globais da pizza inteira; observação. Cada metade teria um único título. Linhas de retiradas e adicionais somente quando houver escolhas.

O usuário aprovou: “enteao otimo, implemente em todos os elegiveis e liste aqui no final ao terminar”.

Escopo: reorganizar a conferência expandida da Sacola para todas as pizzas de dois sabores e combinações permitidas. Agrupar dados dos sabores confirmados e personalizações já preservadas em cartReview, sem alterar conteúdo, preços, quantidade, exclusão, edição, payload ou backend. Pizzas de um sabor e produtos comuns preservam a organização existente, pois não possuem metades a agrupar. Manter Ver detalhes/Ocultar detalhes e os controles existentes.

Evidências locais: src/pages/catalog/_components/bagReviewUtils.ts recupera as composições por sabor confirmado; src/pages/catalog/page.tsx atualmente apresenta as composições separadas das seções de cartReview; PizzaBuilder.tsx gera os títulos 1ª metade · sabor, 2ª metade · sabor e Pizza inteira. Decisões preservadas: DEC-CATALOGO-146 e DEC-CATALOGO-192.
