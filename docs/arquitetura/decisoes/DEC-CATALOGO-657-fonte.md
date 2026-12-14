# DEC-CATALOGO-657 — Etapas de fechamento e recebimentos recolhíveis no Caixa

Status: approved_later. Aprovação explícita em 23/11/2026.

> corrija só no Caixa conforme os Visualizes, com Fechamento abrindo na etapa certa, data e operador no cabeçalho, recebimentos recolhíveis e troco de PC devolvido só no histórico do pedido. atualize pelo mesmo atalho do Redmi.

- Fechamento abre em Conferir dinheiro no turno aberto, em Acompanhar destinação quando há destinação em andamento e no Comprovante quando encerrado. Preservar perfis, recontagem, rateio, validação gerencial e fluxo de destinação de DEC-CATALOGO-603 e DEC-CATALOGO-656. Fonte visual: `caixa-diferenca-no-fechamento.html`, linhas 45–99.
- No cabeçalho do Caixa do dia e de Fechamento, mostrar data local e operador. Na tela de lançamentos do Caixa, incluir Recebimentos digitais recolhíveis por Forma de pagamento ou Plano de contas, usando o período selecionado. Separar o valor recebido do líquido confirmado em banco e do dinheiro da gaveta conforme DEC-CATALOGO-655. Fonte visual: `caixa-recebimentos-e-passagem-de-turno.html`, linhas 83–136 e 188–260.
- Remover da lista de lançamentos e do extrato as duas pontas do troco de PC integralmente devolvido no mesmo turno e sem divergência. Manter no histórico do pedido. A custódia em trânsito, a divergência e as movimentações de custódia entre turnos preservam o recorte físico de cada turno, conforme DEC-CATALOGO-603. Evidência: `codex-clipboard-754c351f-46f4-4ceb-8765-455c6b38db22.jpg`, pedido #000033 com saída e retorno de R$ 10,00.
- Escopo: Caixa da Matriz e projeção dos seus lançamentos. Publicação na prévia local usada pelo atalho existente do Redmi.
