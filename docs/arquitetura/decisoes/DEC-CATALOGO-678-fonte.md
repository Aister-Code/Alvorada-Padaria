# DEC-CATALOGO-678 — Troca de turno junto aos Lançamentos do Caixa

Aprovação explícita na conversa para implementar exclusivamente no Caixa e atualizar o contrato. A referência é o Visualize `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/caixa-troca-de-turno-com-rateio.html`, nas funções `toolbar`, `dashboard` e `form`. O último pedido posiciona Trocar turno à esquerda de Extrato na mesma linha de Lançamentos.

- Trocar turno abre a conferência do fechamento existente para o operador autorizado. O destinatário do repasse vê Receber turno e confere o valor antes de aceitar.
- Na destinação, Fica no caixa identifica o valor que permanece para o próximo operador. O excedente segue para o cofre com a confirmação prevista no fechamento.
- Falta e sobra usam o rateio e a validação do gerente da DEC-CATALOGO-656. A abertura do próximo turno segue os aceites exigidos no fechamento existente.
- O cadastro das classificações do rateio fica em Mais do Caixa, Gestão financeira, Plano de contas.
- A atualização móvel usa o atalho documentado em `docs/padroes/HttpsLocal.md`.
