# DEC-ERP-707 — Auto-Save do PDV e Balcão e venda confirmada

O usuário aprovou o Lote 2A do Bloco 2 nesta conversa. O escopo inclui a camada de IndexedDB, os pontos de edição do PDV e Balcão, o schema e os fechamentos de venda no Convex.

- Armazenar rascunhos por unidade, operador e contexto. Guardar a versão de origem das edições e a identificação das operações em trânsito. A recuperação compara a versão com o pedido atual e usa a identidade original ao repetir uma operação de resultado incerto.
- Exibir Salvo neste aparelho após a gravação local e Confirmado no servidor após a confirmação. Excluir os dados locais confirmados. O Convex continua responsável por preços, autorizações, validações e pelo estado do pedido.
- Os dois fechamentos de venda para pedidos nativos gravam, na própria transação da venda, um registro único por unidade e pedido. O registro identifica a venda e cada item ativo com ID estável, produto e quantidade confirmada. O Bloco 3 poderá consumir esse registro para dar baixa no estoque.
- O Lote 2B abrange a integração do Auto-Save às telas de Mesas, Pagamentos e Agenda.
