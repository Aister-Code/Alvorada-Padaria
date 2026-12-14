# DEC-CATALOGO-546 — Pagamento junto ao total no Delivery

Status aprovado em 05/11/2026. Após a proposta de colocar **Pago** e **Parcial R$ 20,00** ao lado do total, o usuário autorizou: “os ctas nao foram corrigidos, verifique e ajuste. pode mplementar tbm em relacao ao pagto (pago e parcial)”.

- No cartão de Delivery, colocar os selos factuais Pago e Parcial junto ao total, mantendo o valor efetivamente recebido para Parcial. Preservar saldo a pagar, avisos, acesso ao pagamento, legibilidade e temas dia/noite.
- A captura inicial mostra Pago na linha de quantidade, acima do total (codex-clipboard-bd3c1282-48e3-4b65-b71f-90e1b593f9f4.jpg). A captura de retorno mostra Parcial abaixo do total na ficha aberta (codex-clipboard-1f874ecb-b1e1-4b45-ad55-fa82e70e5740.jpg).
- Reutilizar os selos de CounterOrderPayment e OrderCardFinancialSummary. Manter a origem factual, as regras financeiras e os demais setores. A correção dos CTAs de Prontos segue a DEC-CATALOGO-533.
