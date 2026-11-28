# DEC-CATALOGO-616 — Conversas no cabeçalho do Delivery

Aprovação explícita nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-616, atualizar o contrato e implementar o balão de Conversas no Delivery conforme o Visualize, com contador, as duas abas e o atalho de configuração pro gerente.”

## Fontes

- C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/conversas-no-delivery.html, SHA-256 8D7154AFF45330415480F205DB5D14FA3D0853E42D3913DE4A5B79888F83AAE3.
- docs/arquitetura/decisoes/DEC-CATALOGO-615-fonte.md.
- src/pages/catalog/_components/OperationalStageConversations.tsx e convex/ojc/whatsapp.ts.
- https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html#notifications

## Escopo

- Reutilizar o balão do cabeçalho do Delivery. Abrir o painel sobre a fila ativa com as abas WhatsApp e Pedidos da etapa. A caixa oficial usa as conversas existentes e fica acessível mesmo quando a fila de pedidos está vazia. Mostrar a contagem de mensagens não lidas no balão e na aba, respeitando sessão, unidade e permissões existentes.
- Usar as ações atuais da conversa oficial, inclusive responder no WhatsApp e abrir Nova venda. O atalho Configurar WhatsApp usa a seção já existente em Gestão, restrita à gerência. Manter as conversas das filas no seletor de etapas e em outros módulos conforme o comportamento atual.
- Limitar leituras e manter paginação. Atualizar e validar a prévia mobile. A comparação do restante do Delivery com o Odoo é uma avaliação para nova aprovação.
