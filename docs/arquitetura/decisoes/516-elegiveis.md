# DEC-CATALOGO-516 — elegíveis

Lista comunicada antes de implementar: Balcão/PDV, Mesas/comandas, Encomendas, Delivery/Atendimento e consumo com recebimento por componentes compartilhados.

- CounterOrderPayment: cabeçalho Pagamento, nome, link Banknote, histórico recolhido, recebimento simples sem conferência do Caixa misturada.
- OrderPaymentDetails/OperationalAccountPayment: mesmas ferramentas nas entradas de pagamento equivalentes, mantendo assinatura e permissões anteriores.
- ReceiptPaymentFields e PaymentAllocationEditor: único PaymentMethodSelect, preservando evento, opções, id, rótulo, disabled e cálculo.
- PaymentControl: registros factuais no Histórico, sem duplicar snapshots; ações de conferência/acerto conservadas no Caixa e ferramentas de outros perfis preservadas.
- CaixaPage/FinanceQueue: visita autorizada à fila existente, unidade explícita, pedido selecionado mesmo fora da primeira página, voltar e busy preservados.
- OrderFinancialHistory: ordenação canônica existente, recibo vinculado aberto e com dois pulsos laranja via hook de chegada; localizar nas páginas históricas sem criar uma segunda fonte de dados.
- Não elegíveis: telas sem permissão de Caixa ou sem lançamento não recebem ícone; escolhas quadradas, unidade, maquineta e demais selects não financeiros não ganham variante local. Dashboard e seu Banknote permanecem fonte verificável protegida.
