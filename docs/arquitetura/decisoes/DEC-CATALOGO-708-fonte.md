# DEC-CATALOGO-708 — Checkout público com pagamento online prévio, Gestão centralizada e avisos da jornada

O usuário aprovou a prévia `dist-ssr/visualize/checkout-online-e-gestao.html` e confirmou explicitamente a DEC-CATALOGO-708 na conversa de 01/12/2026.

- Mascarar o celular. Salvar o endereço e avançar diretamente ao pagamento. A seta do cabeçalho volta do editor e a revisão continua antes do envio ou da cobrança.
- Separar Pix online e a integração futura de cartão das opções de cartão na maquineta e dinheiro com troco. Validar no servidor horário, modalidade e política de pagamento. A confirmação do PSP libera exatamente um pedido e registra o recebimento.
- Reunir na Gestão a política online, estado das integrações Pix, cartão e WhatsApp, taxas e horários. Manter credenciais no servidor e a aprovação da conta bancária com a proprietária.
- Entregar avisos automáticos da jornada mediante consentimento do cliente e integração homologada, incluindo Entregue ou retirada concluída. As telas internas distinguem pagamento confirmado e saldo a receber.

Fontes verificáveis: prévia aprovada, `convex/catalog/requests.ts`, `convex/operations/deliveryPixProvider.ts`, `convex/operations/orderNotifications.ts` e `convex/business/receivingSetup.ts`.
