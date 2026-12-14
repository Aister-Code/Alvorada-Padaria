# DEC-CATALOGO-517 — elegiveis

- PaymentControl: recebimentos de Balcao/PDV, comanda/Mesas, Encomendas, Delivery e Caixa; alteracao, devolucao, troco e conferencia do mesmo formulario. Hook limitado aos campos monetarios editaveis.
- PaymentAllocationEditor: valores editaveis da divisao/preferencia; Restante somente leitura nao recebe reenquadramento.
- ReceiptPaymentFields e PaymentControl: maquineta cadastrada, Pix opcional e fallback legado usam PaymentMethodSelect existente.
- useOrderActionReveal: reutilizar geometria e margens existentes em funcao especifica de campo/rotulo; preservar chegada de cards, total/CTA e remocao.
- OperationalDialog: evitar scrollIntoView generico somente no escopo financeiro tratado; outros campos e dialogos permanecem.
- App/AttentionCenterPanel/AdministrativeInbox: contexto direto de aviso retorna a origem, inclusive mensagem, fila e assunto indisponivel; Central aberta normalmente conserva retorno as mensagens. Sem reconhecer avisos ou mudar permissoes.
- Nao elegiveis: outros seletores, preco unitario, campos nao financeiros, resumo somente leitura, formulas, backend, dados comerciais e demais variantes do catalogo.
