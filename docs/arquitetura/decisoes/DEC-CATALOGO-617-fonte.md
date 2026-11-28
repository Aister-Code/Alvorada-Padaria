# DEC-CATALOGO-617 — Próxima ação no Delivery

Aprovação explícita nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-617, atualizar o contrato e implementar Recebidos com tempo na fila, Prontos com A conferir ou Aguardando entregador e Maquinetas no menu, com aviso se bloquear a saída. Depois atualize o mobile no Redmi.”

## Fontes

- C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-proxima-acao.html, SHA-256 08B43747FACDA9460575BEBFE312DABC37C2238BC0BBBD29E3784CA1DFBB1797.
- DEC-CATALOGO-616 para cabeçalho e acesso a Conversas.
- src/pages/catalog-reception/page.tsx, src/pages/catalog/_components/OrderTracking.tsx e src/pages/operations/DispatchPanel.tsx.
- convex/catalog/operationalOverview.ts, convex/operations/serviceJourney.ts e convex/operations/dispatch.ts.
- https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/preparation.html

## Escopo

- Mostrar o tempo na ficha de Recebidos desde o horário registrado do pedido e atualizar enquanto a fila estiver aberta. Usar as datas existentes do cardápio e do PDV. Na ficha fechada, disponibilizar a ação de envio existente e manter a revisão quando exigida. Não inventar limite de atraso.
- Na ficha de Prontos, indicar A conferir enquanto a conferência atual estiver pendente e Aguardando entregador quando o pedido estiver conferido e ainda não houver entregador designado. Usar a confirmação da versão atual da ficha e preservar a designação e a liberação que já movimentam o pedido.
- Mover Maquinetas para o menu usando os controles e as permissões atuais. Na ficha, exibir aviso quando a maquineta estiver impedindo a saída, com as ações de resolução existentes. Preservar as demais travas, estados de expedição, Entrega e Acerto.
- Validar os fluxos afetados e atualizar a prévia mobile. Nenhum staging, commit ou push foi autorizado.
