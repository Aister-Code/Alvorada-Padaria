# DEC-CATALOGO-321 — Acompanhamento interno

Status: approved_later. Aprovação direta em 2026-10-09: “implemente o que vc sugeriu no passo anterior tbm”. A resposta anterior enumerou Atendimento, Conferência, Entregador, Mesas e balcão, Caixa mobile e desktop, como elegíveis para a linha vertical da DEC-CATALOGO-320. Nesta tarefa o agente confirmou esses cinco setores em comentário ao usuário.

Reutilizar a geometria, os marcadores, a tipografia e as cores aprovadas em `DEC-CATALOGO-320-fonte.md`, incluindo dia e noite. As telas internas preservam autoria, ações, impedimentos e histórico. Conclusões somente por fatos registrados, sem avanço pelo relógio. Etapas futuras visíveis. Cancelamento ou conteúdo alterado interrompem conclusões atuais que perderam validade.

Fontes verificáveis: `convex/catalog/tracking.ts` (projeção pública e autorização do atendimento); `convex/operations/fulfillment.ts` (sender, owner, preparo físico, checkedKeys, cestinhas, release, service e fingerprint); `convex/operations/dispatchContracts.ts` (assigned, departed, delivered); `convex/operations/financeContracts.ts` (receipt, checked, saleId, finalized e netReceived); `convex/operations/finance.ts` (balanceCents e settlementRequired).

O nome “Conciliado” sugerido antes do exame do código não descreve a conferência do caixa: `convex/operations/reconciliationContracts.ts:5` proíbe habilitar reconciliação nesta fundação; `convex/operations/accounting.ts` retorna reconciliationEnabled false. Usar “Conferido pelo caixa” para o fato existente. A integração bancária não está autorizada nesta tarefa. Reutilizar as permissões atuais, sem conceder setores ou alterar etapas operacionais.

Atendimento recebe uma projeção autenticada com os mesmos marcos do cliente. Conferência usa passos próprios: encaminhado, assumido, preparo confirmado, itens conferidos, cestinhas numeradas, liberado. Mesas/balcão usam encaminhado, preparo, conferência e serviço/retirada. Entregas usam designado, a caminho, entregue. Caixa usa a receber, recebido, conferido e atendimento finalizado, que permanece condicionado aos fatos físicos e financeiros existentes.
