# DEC-CATALOGO-474 — retirada principal e etapa factual na ficha

Aprovação humana: “excelente, implemente em todos os elegíveis: Confirmar retirada como ação principal em Prontos e Entregue na ficha após confirmar, mantendo Pago, conferência, permissões e o padrão dia e noite. mostre no mobile”.

Proposta imediatamente anterior aprovada: ação Confirmar retirada na ficha elegível, observando conferência e permissões; texto Entregue após a confirmação, com Pago separado. Evidência local anterior: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-pagamento-473/demo-retirada/03-entregues-pago.png e verificacao.json: Prontos 1→0, Entregues 0→1, Pago preservado, texto antigo Pronto na ficha.

## Limites e fontes verificadas

- Aplicar aos pedidos elegíveis de Balcão, consumo local e retirada, nas unidades e perfis já autorizados. Não converter entrega externa em retirada; não alterar Mesas, rascunhos, históricos fechados, fila de conclusão ou regras de pagamento.
- Reutilizar OrderConferencePrimary/ConferenceConfirmation quando há conferência e PaymentControl/action serve quando não há registro de conferência. A consulta indefinida não autoriza fallback. Finance.detail.ready já depende de conferenceReleased: conferência exigida, alteração de conteúdo, cancelamento e confirmação física anterior continuam bloqueando retirada indevida.
- A ação primária tem o texto aprovado Confirmar retirada e o mesmo DeliveryActionButton canônico, sem variantes locais. A conferência pendente conserva sua revisão/confirmar/encaminhar existentes antes da retirada. A operação existente mantém versão, fingerprint quando aplicável, chave idempotente, autorização e histórico. Não cadastrar outro endpoint de retirada nem simular entrega apenas no cliente.
- Manter a autorização do perfil e unidade, inclusive roteamento financeiro existente de gerente/caixa versus atendimento. Não exigir recebimento como nova regra para registrar fato físico; quando já pago, Pago permanece baseado no recebimento factual. Não realizar baixa financeira, conferência de caixa ou encerramento automaticamente.
- A ficha usa journeyStage, já retornado por venda.presencial.list, para Entregue nos fatos delivered e completed não cancelados; fechados legados com status pago conservam seu contexto financeiro histórico. Pago continua independente. Nunca deduzir entrega só da fila selecionada, de status pronto, de forma escolhida ou do total.
- Ao concluir a retirada na fila Prontos, liberar a seleção antiga para não reinserir um snapshot Pronto após o pedido sair da fila. Não mudar a política de retenção de edições/paginação em andamento. Contadores continuam vindos do backend; não forçar passagem por Entregues caso os fatos existentes já impliquem Concluídos.
- Suprimir a ação física duplicada na tela financeira do Balcão; pagamento continua pelo menu único. Outros consumidores de PaymentControl mantêm o comportamento padrão.
- Bloquear ações da ficha durante a operação e conservar feedback canônico. Dia/noite, escala de leitura, dimensões e ícones usam os componentes existentes.

Fontes: src/pages/presencial/page.tsx (footerAction e texto statusLabels[order.status]); convex/venda/presencial.ts (journeyStage); convex/operations/serviceJourney.ts (stage por fatos físicos/financeiros); OrderConferenceBoard.tsx; PaymentControl.tsx; finance.ts serve; financeHelpers.ts; fulfillment.ts; DEC-CATALOGO-473. Sem alterações funcionais de backend, schema, preços, pedidos reais, staging, commit ou push.
