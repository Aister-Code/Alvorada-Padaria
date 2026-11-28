# DEC-CATALOGO-363 — Central de produção com filtros

Status: approved_later. Fonte: usuário nesta conversa, 15/10/2026: “aprovado, implemente a central de produção com Todos os postos e os filtros sugeridos, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída. ajuste um layout pratico e premium”.

Proposta imediatamente anterior aprovada:

1. Aproveitar a tela Produção já existente, acessível pelo rodapé. Não criar outro atalho. Os acessos existentes e filas Em preparo mantêm suas funções.
2. Todos os postos reúne os itens de preparo dos postos autorizados, incluindo origens Delivery, Balcão e Mesas. Gerentes/proprietários possuem visão geral; colaboradores veem somente postos atribuídos. Separação/conferência permanece em seu fluxo existente.
3. Filtros: posto (Todos, Tradicionais, Artesanais, Pizzas, Montador), origem (Todas, Delivery, Balcão, Mesas), situação (Todas, Aguardando início, Em preparo). Retirada do cardápio corresponde ao Balcão.
4. Busca por cliente, celular, pedido ou nome do produto. Consultas não alteram preparo. Ordenar pelos itens mais antigos primeiro e mostrar espera.
5. Layout prático e premium reutiliza cabeçalho, busca, botões, popover, campos e cards canônicos, com filtros compactos para preservar área útil, seleção e redefinição claras, dia/noite e mobile/desktop. Preservar modo bancada, dois/quatro cards, lupa, receitas, conversa, idempotência e permissões de ações.
6. Manter etapas, caixa, pagamentos, alertas, responsáveis, usuários e PINs anteriormente aprovados.

Evidências locais anteriores: src/pages/production/ProductionBoard.tsx; src/pages/production/ProductionItemCard.tsx; convex/production/board.ts; convex/production/stations.ts; convex/production/contracts.ts; src/pages/catalog/_components/OperationalOrderSearch.tsx. Cópias anteriores e hashes em qa363/before-source e source-before.json, no diretório local de visualizações desta conversa.

A aprovação autoriza registrar esta decisão e ajustar contrato/linha de base para o escopo aprovado. Sem staging, commit ou push, alteração de permissões ou operação de pedidos reais. Usar testes isolados e fixture visual local; preservar a restrição anterior de não navegar no preview ERP. Ativação local reutiliza cópias autorizadas antes/depois em qa334, sem modificar dados.
