# DEC-CATALOGO-353 — Valor original e auditoria da devolucao

Status: approved_later. Evidencia do dialogo de 14/10/2026.

Proposta anterior: "Sobre o valor: Total previsto mostra R$ 0,00 porque calcula o resultado apos cancelar integralmente. Isso independe do caixa. Recomendo mostrar tambem o valor original do pedido para evitar confusao."

Usuario: "qndo o pedido jah tiver pagamento, jah previu o estorno do caixa? devera ser feito comunicado para estorno do caixa tbm, como vc sugere essa solucao? implemente o que vc jah sugeriu acima"

## Implementacao autorizada

Exibir Valor do pedido na janela canonica de cancelamento, antes do Total previsto e da pessoa/motivo; usar current.totalCents factual do detalhe autorizado (inclui frete/desconto e alteracoes previamente aprovadas) e tipografia/formatador existentes. Nao recalcular a partir de preco atual de catalogo e nao confundir valor com recebimento. Aplicar tanto cancelAllInicial quanto quantidades todas zeradas, autorresposta ou solicitacao a outra pessoa, temas e contextos Delivery/balcao/mesas que ja reutilizam OrderChangeEditor. Edicao nao cancelante preserva apresentacao anterior. Revisao concorrente continua obrigatoria por fingerprint, sem gravar/aprovar/reembolsar qualquer pedido nesta tarefa.

Auditar estorno existente e verificar fluxo em banco ficticio para pagamento dinheiro/credito/debito/Pix: solicitacao nao devolve; recusada nao altera; aprovada calcula saldo negativo; impede check prematuro; caixa autorizado confirma devolucao com referencia e autoria; repeticão de operacao nao duplica; recebimento/venda originais mantidos; ajuste contabil ocorre na conferencia existente. Alteracao funcional somente na apresentacao do valor; backend liberado APENAS changes.test.ts, demais regras financeiras protegidas.

## Evidencias locais

- changes.detail:467-490 retorna data.source.totalCents. OrderChanges.tsx:273-277/628-633 atualmente apresenta somente a projecao das linhas, que e zero no cancelamento total. current ja e leitura autorizada e possui fingerprint; preserva regras da DEC351 e X da DEC352.
- changes.ts:1003-1075 em apply mantem recebimento anterior e reabre financeiro quando total muda (adjustmentVersion/state pending/event order_adjusted); nao apaga vendas/receipts.
- financeContracts.ts:188-203 netReceived soma receipt+suplementos menos refunds. finance.detail:99-111 calcula balanceCents=total-netReceived.
- PaymentControl.tsx:281-302 apresenta Devolucao pendente e acao Registrar devolucao; refund:finance.ts:677-703 exige permissao de caixa, ajuste autorizado, saldo real devido, referencia e motivo; check:724-786 exige saldo conciliado e posta ajuste sem recriar venda.
- FinanceQueue/finance.queueSource:271-399 reusa fila Conferencia de registros pending. Central/OrderCancellationNotice avisam autorizacao do cancelamento e respostas; comunicado financeiro especifico de estorno nao existe.

## Proposta de comunicado — ainda para avaliacao do usuario

1. Somente cancelamento aprovado (ou reducao autorizada) com valor recebido maior que novo total gera pendencia financeira; solicitacao/refusa nao geram devolucao e pedido sem recebimento nao gera estorno.
2. Projecao a partir do MESMO orderFinancialRecord/saldo de finance, sem segunda tarefa ou cifra manual. Separar estados Devolucao pendente e A conferir depois da devolucao.
3. Aviso persistente para papeis Caixa/gerente/proprietarios autorizados na unidade enquanto ERP aberto; ciencia nao quita, seguir infraestrutura canonica de avisos/modal e nunca duplicar publisher.
4. Caixa recebe atalho Devolucoes (contador) e abrir pedido exato com nome numero valor e metodo factual, usando PaymentControl; distinguir caixa/pagamento escolhido/valor realmente recebido.
5. Confirmar devolucao realizada com referencia/autoria/hora e registrar nos historicos financeiro e do pedido; comprovante/referencia da operadora/banco para cartoes/Pix, sem afirmar devolucao externa automatica. Conferencia existente encerra pendencia financeira, sem depender de cestinha/liberacao fisica.
6. Resposta ao solicitante e responsavel por cancelamento apos estorno/conferencia, preservando aprovacao e auditoria anterior. Outros autorizados mantêm poder de executar, sem inferir operador online.

Esses seis pontos sao proposta nova solicitada para explicar nesta rodada, nao estao implementados sob a aprovacao da recomendacao anterior (somente Valor do pedido). Implementacao de avisos novos requer decisao aprovada conforme AGENTS.md. Nao alterar schema, unidades/papeis/permissoes, autenticacao, caixa/backend, push, API de banco/WhatsApp, dados reais nem publico.

## Validacao

Testes UI de valor factual/dia/noite/quantidade zero/nao cancelante/conflito; auditoria de devolucao real em convex-test isolado, app tipos/build/lint/format e guard:all; preservacao da baseline suja, fontes anteriores e staging vazio. Somente frontend local e QA ficticio; nao ha deploy backend, cloud/HTTPS, commit ou push.
