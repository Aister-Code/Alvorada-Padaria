# DEC-CATALOGO-366 — Preparo nos cards operacionais

Status: approved_later. Fonte verificável: usuário nesta conversa, 15/10/2026: “aprovado, implemente os oito pontos do botão concluir preparo nos cards elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta aprovada imediatamente anterior:

1. Botão Concluir preparo no rodapé do card em preparo, também recolhido, mantendo valor e padrão compacto.
2. Delivery, Balcão, Mesas, Delivery de PDV e os mesmos cards em Todos; resumo numérico continua abrindo a fila.
3. Respeitar gerente/proprietário e atribuições de posto; validar novamente ao salvar.
4. Acesso total conclui todos os itens elegíveis; acesso parcial mostra Concluir meus itens, preservando os demais postos.
5. Itens não iniciados mostram Iniciar preparo; conclusão posterior preserva horários reais.
6. Prontos somente após conclusão de todos os itens necessários; conferência, cestinha e liberação permanecem existentes.
7. Histórico registra itens, responsável e hora; sucesso verde, erro vermelho, bloqueio de toque duplicado e revisão diante de edição concorrente.
8. Ação compartilhada em Grade/Lista, cards recolhidos/expandidos e dia/noite.

Evidências locais: convex/catalog/preparation.ts (authorize, linkedOrder, advancePreparationItem, versões e catalogPreparationEvents); convex/venda/presencialPreparation.ts (authorize, completePresencialItem e eventos); convex/production/stations.ts (assignedStations, canWork); convex/production/board.ts (ações por posto); convex/operations/orderCardHelpers.ts (canReadOperationalOrder). Fontes de montagem: OrderTracking.tsx/CatalogOperationalOrderCard (Delivery e Todos), presencial/page.tsx e TablesPanel.tsx (Balcão, mesas e Delivery de PDV). Componente canônico OrderSummaryCard, Button, useClientRequests e toast já existentes. Cópias anteriores em qa366/before-source.

Implementação: consulta mínima de ação autorizada e mutation transacional compartilhada, reaproveitando os handlers existentes por item, sem usar bypass de coordinator. Fonte/versão e permissões são recalculadas no servidor; fingerprint impede avançar uma etapa diferente em replay ou edição concorrente. Não criar tabelas, alterar usuários, permissões reais, schema ou gerados. Histórico usa eventos existentes. Ativação somente local, após validações e cópias antes/depois na pasta qa334 previamente autorizada. Não navegar no preview ERP anteriormente negado; QA visual com componentes reais em fixture isolada e testes fictícios. Sem staging, commit, push, HTTPS ou operação em pedidos reais.

Complemento técnico do ponto 7 aprovado: o grid canônico mantém o emissor de feedback enquanto um pedido sai da fila, garantindo confirmação após a conclusão. O emissor usa o provider visual existente e descarta resultados de outra sessão. Sem alteração de layout ou permissões.
