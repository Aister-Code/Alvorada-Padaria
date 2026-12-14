# DEC-CATALOGO-615 — WhatsApp oficial e edição do pedido Delivery

Aprovação explícita nesta conversa: “aprovado, pode usar a DEC-CATALOGO-615, atualizar o contrato e implementar o WhatsApp e a edição do pedido conforme o Visualize, com inclusão de conveniência até a conferência final. depois atualize o mobile pra eu conferir no Redmi.”

## Fontes

- C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/whatsapp-pedido-e-configuracao.html
- C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/revisar-pedido-delivery.html
- https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html
- https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/preparation.html
- https://developers.facebook.com/docs/graph-api/webhooks/getting-started/
- DEC-CATALOGO-556, DEC-CATALOGO-343, DEC-CATALOGO-499 e DEC-CATALOGO-501 vigentes.
- convex/ojc/whatsapp.ts, convex/operations/orderNotifications.ts, convex/operations/changes.ts, convex/catalog/attendanceContracts.ts e src/pages/catalog/_components/OrderTracking.tsx.

## Escopo

- Receber conversas de pedido pelo webhook oficial da Meta na caixa existente, com validação de assinatura, unidade, número de destino e idempotência. O atendimento usa o fluxo existente de nova venda. O pedido completo feito pelo cardápio continua entrando em Recebidos. A integração usa a entrada canônica de atendimento, reutilizável por uma futura plataforma própria. Marketplaces ficam fora do escopo.
- Enviar avisos oficiais com consentimento, usando os dois marcos do Odoo (recebido e pronto) ou os dois já aprovados (em preparo e saiu para entrega). Configurar, testar e ativar em Gestão → Empresa e recebimentos. Manter as credenciais no servidor, preservar o aviso manual e validar com dados de teste.
- Reunir troca, remoção, quantidade e inclusão no editor existente da mesma ficha do Delivery, com total anterior, novo total, diferença e registro da confirmação do cliente e de quem solicitou. Respeitar as aprovações comerciais vigentes.
- Até a conferência final, aceitar inclusão de conveniência validada pelo cadastro do produto e encaminhar somente o item novo à Separação, preservando o trabalho existente na Cozinha e controlando a versão do pedido. Preservar as etapas e permissões de conferência e pagamento.
- Validar os fluxos afetados e atualizar a prévia mobile. Nenhum staging, commit ou push foi autorizado.

## Configuração na Matriz

1. No Convex do ambiente da instalação, configurar `ALVORADA_WHATSAPP_ENABLED=true`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_APP_SECRET`, `META_WHATSAPP_VERIFY_TOKEN`, `META_WHATSAPP_ACCESS_TOKEN` e `META_GRAPH_VERSION`. O token de verificação deve ser o mesmo informado no cadastro do webhook da Meta.
2. Na Meta, cadastrar o número do WhatsApp Business, copiar a URL pública do webhook em **Gestão → Empresa e recebimentos → WhatsApp e comprovantes** e assinar o campo `messages`.
3. Aprovar dois modelos de utilidade em `pt_BR`, com três parâmetros de corpo na ordem nome, protocolo e previsão. Para **Pedido recebido e pronto**, preencher `META_WHATSAPP_RECEIVED_TEMPLATE` e `META_WHATSAPP_READY_TEMPLATE`. Para **Em preparo e saiu para entrega**, usar `META_WHATSAPP_PREPARING_TEMPLATE` e `META_WHATSAPP_DEPARTED_TEMPLATE`.
4. Selecionar os avisos, registrar a referência do teste e ativar. Conferir a conexão no ambiente de teste da Meta e, após a ativação, validar uma conversa de teste na caixa do Alvorada e um pedido com consentimento. O endereço `padaria.local` atende à prévia na rede interna.
