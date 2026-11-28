# DEC-CATALOGO-545 — Consulta e extratos de contas a receber

Status: aprovado pelo usuario em 04/11/2026.

Fonte visual verificavel: 545-proposta.html, seis telas de consulta do cliente, detalhe com itens e vendedor, pedido de origem, escolha da impressao e extratos resumido/detalhado para assinatura. Os valores da proposta sao ilustrativos e nunca devem ser cadastrados em producao.

Pedido textual: "tem como consultar o q o cliente esta devendo? a lista dos debitos e data de vencimento e tbm se quiser abrir e ver os itens e quem vendeu? tbm tem como gerar uma versao para impressao e assinatura na impressora termica?"; "mostre no visualze cada tela por gentileza". Aprovacao: "implemente, mas tbm seja possivel ver lista de contas a receber geral, por periodo. nesse caso cada cliente esta na lista e abaixo os debitos resumidos, com data de compra vencimento e valores".

## Escopo aprovado

1. Consulta de contas abertas por cliente, datas reais de compra e vencimento, valores, parcelas, recebido e saldo. Nao somar o valor integral da venda por parcela.
2. Detalhe dos itens/personalizacoes e vendedor real (ID/nome), diferente de quem recebeu o pagamento. Pedido original e historico sem alterar a etapa.
3. Lista geral no Caixa, agrupada por cliente; periodo explicito por compra ou vencimento, sem datas inclui todos. Paginacao sem apresentar subtotal de pagina como total geral.
4. Selecao de contas e extrato termico resumido ou detalhado, 80mm/72mm, emitente, datas, saldos, totais, nome/assinatura/data. Documento de conferencia, nao recibo nem reconhecimento juridico presumido. Usar fila e estacao de impressao existentes, permissoes, snapshot verificado e idempotencia.
5. Recebimento, distribuicao manual/automatica, parcial, Agenda e Caixa da DEC544 preservados. Identidade por ID real; permissoes financeiras atuais. Nao inventar vencimento, vendedor ou cadastro legado.
6. Reutilizar componentes canonicos e padrao dia/noite; testes isolados, nenhum pagamento/cadastro/envio real para QA. Preservar todos os arquivos fora do escopo, sem staging/commit/push.
