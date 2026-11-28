# DEC-CATALOGO-471 — ação única para retomar o rascunho na origem

Fonte humana: “creio q o rascunho nao tenha a necessidade de expandir, somente ter um icone que retorna para o local de origem do pedido para dar sequencia ou ser fechado, com mensagem perguntando antes”.

Orientação aprovada: substituir a expansão do cartão do rascunho por um ícone de Retomar pedido; abrir diretamente a edição no PDV ou comanda correspondente, preservando número, cliente e configurações; permitir continuar ou Encerrar rascunho no contexto de edição; confirmação somente para encerrar, conservando registro e histórico. Os pedidos com itens mantêm sua expansão.

Aprovação explícita do usuário: “excelente, implemte em todos os elegiveis”.

## Contrato da implementação

- Retomar pedido usa botão contextual e ícone direcional Lucide canônicos, com nome acessível e identificação ao passar o mouse. Apenas rascunhos recebem esta ação; o cartão fica sem expansão nem ações secundárias. Preservar o destaque aprovado em DEC470.
- Ler o destino por consulta autenticada e atual, baseada na classificação de DEC468: PDV (incluindo suas modalidades) ou a comanda vinculada na mesma unidade. Não criar outro pedido nem inferir o destino pelo nome do cliente. Sem destino válido, bloquear a retomada. Retomar não grava dados nem exige confirmação.
- Reutilizar VendaPage e TablesPanel na camada operacional canônica, mantendo o pedido de origem e o retorno ao Histórico. Depois de incluir itens, manter a edição normal e a confirmação explícita; não antecipar preparo.
- Rascunhos do PDV usam a transação existente cart.cancel com snapshot e requestId. Comandas vazias usam mesas.changeState com versão e suas restrições existentes. Confirmar antes, sem apagar dados, contornar permissões ou aceitar alterações concorrentes silenciosamente.
- Texto aprovado do diálogo: título “Encerrar este rascunho?”, corpo “O registro e o histórico do pedido serão preservados.”, ações “Voltar” e “Encerrar rascunho”. Nenhuma mutation ao abrir o diálogo ou escolher Voltar.
- Reutilizar mensagens, headers, fichas, edição, quantidade e ajuda canônicos. Operação em andamento protege navegação e repetições; falha incerta conserva a identidade da operação.

Fontes locais verificáveis: DEC468/469/470; OrderSummaryCard.tsx, OrderDraftResume.tsx, VendaPage, Carrinho, TablesPanel, venda/cart.ts, venda/mesas.ts e o classificador orderDraft.ts. Rascunhos já expostos no Histórico compartilham o mesmo comportamento em Balcão e Mesas; não criar uma nova fila nem alterar classificação ou contadores nesta tarefa.

## Conferência do histórico após encerrar

A prévia real confirmou o cancelamento idempotente e a permanência do registro, mas expandir o registro encerrado disparava OrderPaymentDetails sem movimentação financeira e a consulta lançava finance_unavailable, ocultando o restante do Histórico. Como correção necessária à preservação do histórico aprovada, o read model presencial informa disponibilidade financeira factual: pedido cancelado só monta o controle financeiro se existir orderFinancialRecord na mesma unidade e pedido. Os fatos e eventos históricos permanecem acessíveis; registros financeiros existentes mantêm o controle anterior. A ampliação de escopo foi precedida de conferência por hash da fonte contra a linha de base original.
