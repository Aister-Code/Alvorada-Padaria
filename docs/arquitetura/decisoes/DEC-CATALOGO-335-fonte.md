# DEC-CATALOGO-335 — Resumo, aceite, consulta e conversa manual por pedido

Status: approved_later. Fonte verificável: proposta de seis itens apresentada nesta conversa e aprovação literal do usuário em 10/10/2026: “implemente”. O pedido anterior solicita nome/hora/item/valor sem Pedido recebido/Próximo, cestinha no passo devido, consulta por nome/celular, aceite ao lado do valor e chat por card com alerta persistente.

## Seis pontos aprovados

1. Resumo interno em Recebidos: nome e horário, item resumido e total; manter sequência informativa e chevron, retirar textos redundantes Pedido recebido/Próximo, referência do pedido na expansão. Cestinha só após numeração real. Alertas impeditivos continuam visíveis. Preservar letras/bordas DEC-334 e ramo público.
2. Aceitar ao lado do valor nos pedidos realmente recebidos e perfis autorizados, reutilizando guards existentes, expectedVersion e prevenção de duplicidade. Revisar quando alteração impedir aceite. Sem efeito financeiro no aceite.
3. Consulta Nome, celular ou pedido nas filas elegíveis; normalização de nomes/telefones e pesquisa no servidor antes da página final, inclusive além da primeira página. Preservar escopos de unidade, posto, entregador e papel. Reiniciar cursor/expansão ao mudar busca.
4. Chat no canto superior direito do card junto ao chevron, somente cliente com celular e operador com autorização do gerente e número ativo. Abrir WhatsApp/rascunho não envia nem encerra conversa. Identidade canônica do pedido, nunca trocar conta WhatsApp automaticamente.
5. Registro MANUAL por pedido A responder → Em atendimento → Atendido, com responsável, versão, persistência, auditoria/idempotência e sinal laranja no card/seletor até atendimento confirmado. Ciente, consulta, aceite, pagamento e mudança de etapa não encerram conversa. Sem contar mensagens recebidas automaticamente e sem API/webhook. Sem migrar estado ou mutar pedidos existentes.
6. Aplicar elegíveis: Delivery/Atendimento, Todos por setor, Preparo, Separação/Conferência, Entregas, Caixa, Balcão/Mesas, Histórico e cestinhas; preservar itens/receita, mesa/comanda, impedimentos e pagamento próprios. Cards agregados de mesa livre e público não são elegíveis a chat/aceite. Modos dia/noite e mobile/desktop P/M/G.

## Evidências locais

- src/pages/whatsapp/CatalogAcceptance.tsx e convex/catalog/attendanceOrders.ts: ação autenticada/versionada de aceite sem pagamento.
- convex/catalog/tracking.ts e operationalOverview.ts: resumo atual sem nome do item e ausência de busca textual.
- convex/operations/fulfillment.ts: cestinha numerada por responsável da conferência, por ação factual.
- src/pages/whatsapp/ManualWhatsAppPanel.tsx e convex/operations/manualChannels.ts: mensagens permanecem no WhatsApp, permissão de acompanhamento e número ativo.
- OrderSummaryCard.tsx e OrderQueueProgress.tsx: primitivas internas canônicas e textos redundantes de contexto.
- DEC-CATALOGO-334-fonte.md: legibilidade, ícones informativos, ciência separada. DEC-CATALOGO-335 prevalece somente quanto ao resumo redundante aprovado, sem substituir fatos/histórico.

Registrar contrato e linha de base antes de editar. Não alterar arquivos gerados, credenciais, PINs, preços, permissões existentes ou dados reais. Sem staging, commit, push, publicação HTTPS ou envio de WhatsApp. Ativação local somente após validações e preservação dos dados.
