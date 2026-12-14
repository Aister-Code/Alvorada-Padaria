# DEC-CATALOGO-658 — Rótulo por conta de recebimento no Caixa

Status: approved_later. Aprovação explícita em 23/11/2026.

> troque Plano de contas por Por conta de recebimento e mostre no Visualize como ficaria o plano de contas completo, com despesas fixas, folha e receitas eventuais, separado da conta de onde sai ou entra o dinheiro.

- Em Recebimentos digitais, trocar o rótulo do segundo agrupamento para **Por conta de recebimento**. Preservar a lógica aprovada na DEC-CATALOGO-657 e o cadastro gerencial da DEC-CATALOGO-281.
- O plano ampliado é uma proposta visual. Mudança no cadastro contábil ou no fechamento depende de aprovação de escopo próprio.
- Evidência: `src/pages/caixa/_components/CashDigitalReceipts.tsx`, seletor Agrupar recebimentos e agrupamento `byAccount`.
