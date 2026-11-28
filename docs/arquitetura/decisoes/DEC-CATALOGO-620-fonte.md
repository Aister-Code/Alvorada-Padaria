# DEC-CATALOGO-620 — Ficha de Em preparo e Suporte no Delivery

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-620, atualizar o contrato e implementar a ficha conforme o Visualize, com subtotal, frete e total separados, timer ao lado do horário e Busca geral em Suporte. Depois valide e atualize o mobile no Redmi.”

## Fontes

- Visualize aprovado: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-em-preparo-ficha-recolhida-e-expandida.html, SHA-256 B9C3095EC1CA893F5182E5B063DA0970545860388016919050BFCD448D42EBCC.
- Pedido de ajuste na conversa para separar os valores em linhas e mover o botão de interrogação para o Suporte do menu.
- Conferência no Redmi nesta conversa: primeiro print `codex-clipboard-c98b44de-8b3e-4d5e-ac0d-256726e34149.jpg` e segundo print `codex-clipboard-444fe9d2-d073-4c0d-aa66-eb3ef70f0cda.jpg`, confirmado como referência visual com as ressalvas desta decisão.
- DEC-CATALOGO-539 para detalhes de item e preparador e DEC-CATALOGO-615 para edição e conveniência.
- `src/pages/operations/PaperPreparationChecklist.tsx`, `src/pages/operations/OrderActionsMenu.tsx` e `convex/operations/dineInTiming.ts` para ações e fatos.

## Escopo

- Na ficha de Em preparo do Delivery mobile, agrupar identificação, horário e ações no topo. Na expansão, priorizar a conferência e o envio explícito, mantendo aviso ao cliente, entrega, pagamento e histórico acessíveis.
- Usar uma superfície única com borda discreta na ficha, protocolo e total compactos, atendente junto do cliente e contato alinhado ao endereço. Preservar os alvos de toque e evitar repetir o estado Pago.
- Na ficha recolhida e na expandida, apresentar o subtotal dos itens, o frete e o total como valores distintos, usando o demonstrativo existente e os valores registrados.
- Ao lado do horário, usar o botão existente de Acompanhamento para mostrar o tempo numérico de preparo e destacar o estado do prazo. Usar os inícios e prazos registrados e distinguir ausência de configuração do estado no prazo. Os 15 minutos do Visualize são ilustrativos.
- No menu do Delivery, inserir Busca geral na seção Suporte. A lupa do cabeçalho segue dedicada a pedidos. Validar os fluxos afetados e atualizar a prévia local do Redmi.
