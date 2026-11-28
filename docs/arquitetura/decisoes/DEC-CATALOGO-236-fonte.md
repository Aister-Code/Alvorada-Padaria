# DEC-CATALOGO-236 — Entrega no resumo do pedido

Status: approved_later. Fonte: conversa local de 2026-10-04.

Pedido literal do usuário, após o checkpoint DEC-CATALOGO-235:

> ao inves da palavra frete, colocar entrega. fica mais comum para o interior e dentro da cidade

Substituir apenas o rótulo público “Frete” por “Entrega” no quadro de subtotal/taxa/total do fechamento, reutilizando o componente existente. O rótulo é compartilhado por entrega e retirada, desktop e mobile. Preservar valores, regras, cálculo em centavos, troco, campos, tipografia, layout, persistência e envio indisponível.

Evidência: `src/pages/catalog/_components/CheckoutReviewSummary.tsx`, `CheckoutReviewTotals`, termo da lista de definição que precede `totals.freightCents`. A solicitação muda a copy exibida; não renomeia contratos internos nem reativa ofertas despublicadas.

Atualizar os seletores dos testes existentes para o termo “Entrega” no quadro de valores, distinguindo-o do título da modalidade. Não criar testes adicionais para uma troca de palavra.

Preservação verificável: `%TEMP%/alvorada-checkout236-before.json`, com os treze artefatos anteriores conferidos, HEAD/branch/staging e hashes antes da tarefa. Executar testes existentes pertinentes, lint/formatação dos arquivos tocados e `npm run guard:all`. Sem staging, commit, push ou escrita ao backend.
