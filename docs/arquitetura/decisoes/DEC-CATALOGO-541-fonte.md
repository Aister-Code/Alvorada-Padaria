# DEC-CATALOGO-541 — Entrega, devolucao e credito em produtos

Status: aprovado pelo usuario nesta conversa em 03/11/2026.

## Fonte verificavel

O usuario solicitou discriminar a taxa de entrega no calculo e recalcular quando houver entrega ou troca de endereco. Ao cancelar a entrega para consumir no Balcao, retirar a taxa e tratar a diferenca recebida, incluindo Caixa e custos reais de maquineta. Pediu a opcao de usar o valor em mercadorias, pelo menu de tres pontos. Solicitou tres fundos suaves para identificacao, itens e financeiro.

A proposta imediatamente anterior a aprovacao esta preservada em 541-proposta-aprovada.html. Sua geometria e dados sao apenas demonstrativos; a restricao posterior do usuario prevalece: preservar os dados, tamanhos, distancias e harmonizacoes atuais das fichas, acrescentando somente espaco necessario para novas informacoes.

Aprovacao textual: “poderia ter um icone de entrega no devolver valor, pra saber que é referente a taxa de entrega. excelente, aplique mas mantenha os dados e tamanhos das fichas conforme estao, inclusive as distancias entre elementos e harmonizacoes - exceto os espacos que serao necessarios para introduzir as novas informacoes.”

Autorizacao especifica recebida: “Autorizar contrato e baseline da DEC541”, para taxa de entrega, devolucao contextual com icone de entrega, credito em produtos, Caixa e comprovantes. Preservar os controles DEC540, dados existentes e arquivos sem relacao; sem commit ou push.

## Regras aprovadas

1. Usar o valor oficial da entrega uma vez. Ficha expandida discrimina itens, entrega, total, parcial e saldo; ficha recolhida informa entrega de modo compacto, sem substituir os valores existentes.
2. Cotacao e recotacao por endereco/modalidade usam regras cadastradas. Balcao/consumo em Mesa/retirada retiram a entrega quando a mudanca for confirmada. Preservar itens, preparo, pagamentos, conferencias, permissoes e historico; conciliar entregador/troco pelos controles existentes.
3. Reducao de total primeiro reduz o saldo pendente. So existe valor a devolver quando os recebimentos liquidos excedem o novo total. Nao devolver uma taxa que ainda nao foi paga, nem emitir devolucao duplicada.
4. Devolucao pelo menu unico com icone de entrega e identificacao contextual da taxa. Operadores sem acesso nao recebem novas permissoes. Dinheiro, Pix e estorno no cartao original seguem confirmacao do meio e referencia; solicitacao sem confirmacao nao se torna Devolvido.
5. Usar em produtos e escolha do cliente. Produtos reais/precos oficiais, configuracoes, estoque e preparo normais; aproveitar o credito existente uma vez, sem inventar recebimento nem desconto. Excedente gera saldo a pagar; credito nao consumido permanece a devolver. Historico identifica uso e responsavel. Respeitar autorizacao comercial existente.
6. Saida em dinheiro vinculada ao pedido e ajuste da receita de entrega. Custo de maquineta e separado: registrar/conservar somente valor real comprovado em Taxas de recebimento, reconciliando eventual devolucao da operadora e sem duplicar taxa previamente registrada. Nao cadastrar percentuais ou valores por suposicao. Registrar no ERP nao executa estorno bancario externo.
7. Identificacao em oliva suave, itens em marfim e financeiro em azul suave, com equivalentes dia/noite. Manter cores existentes de tags/alertas/CTAs, tipografia, dimensoes, margens, distancias e controles canonicos. Nao aplicar a geometria demonstrativa do prototipo ao produto.
8. Aplicar a catalogo, PDV, Delivery, mudancas no Balcao/Mesas, Encomendas com entrega, pagamentos, Caixa, relatorios, historico e comprovantes. Historico mais recente primeiro, valores antes/depois, responsavel e referencias. Nao alterar retroativamente dados historicos sem cotacao/acao confirmada.

## Execucao e preservacao

Etapas: calculo e regras financeiras; apresentacao e devolucao pelo menu; testes de recebimento parcial/integral, recotacao, cancelamento, credito em produtos, custos e repeticao/conflito; verificacao mobile/desktop dia/noite; guard:all.

Contrato e baseline da DEC540 arquivados integralmente em qa-ficha-541 antes da captura da DEC541. Nenhum pedido real sera pago, transferido ou devolvido para QA.

## Ampliacao pontual autorizada

O usuario autorizou: “Autorizar somente esses dois arquivos”, para convex/venda/configuredItems.ts e convex/venda/configuredItems.test.ts. Necessidade: impedir que a inclusao/edicao configurada de pizzas e lanches descarte a taxa ja cotada. Entries e hashes originais da baseline permanecem integralmente identicos; somente declaracoes do contrato e integridade foram atualizadas. Capturas inicial e ampliada arquivadas separadamente.
