# DEC-CATALOGO-473 — pagamento contextual na ficha do Balcão

Fonte humana: “excelente, implemente em todos os elegíveis: pagamento em tela própria pelo menu, ficha mais clean e indicação de pago ou saldo pendente. mantenha as regras e o padrão dia e noite e mostre no mobile”.

Proposta aprovada: 473-proposta-aprovada.html, cópia integral do Visualize balcao-pagamento-contextual.html mostrado no turno anterior. O print de origem é codex-clipboard-8fa8bb14-7633-4ba8-b3e1-fc9ba188fddd.png, anexado na conversa.

- Aplicar aos consumidores elegíveis da ficha de Balcão de DEC472, nas filas e Histórico, preservando Mesas, outros módulos e a retomada direta dos rascunhos de DEC471.
- Remover da ficha o bloco permanente de pagamento, lápis e expansor. Preservar contato e demais fatos. Um acesso Pagamento no menu único abre a tela própria canônica, conservando o pedido e o retorno à origem. Não criar outra fila nem etapa obrigatória.
- Mostrar indicador compacto de Pago somente com recebimento factual e saldo zerado; saldo positivo relevante mostra Saldo pendente com valor. Não inferir recebimento a partir de forma selecionada, preferência ou total zero. Preservar pagamentos parciais, devoluções e problemas financeiros; não exibir Pago durante pendência ou devolução. Evitar repetir o rótulo quando já constar do contexto histórico fechado.
- Usar orderPayment.detail e finance.detail/registro existente como fontes, observando canEdit, canReceive, papéis, unidade, estado e fechamento. Em pedidos legados encerrados sem comprovante financeiro, conservar fatos históricos sem inventar recebimento nem saldo devedor.
- Reutilizar OperationalCatalogLayer, CatalogPanelHeader, OrderPaymentPreference, PaymentBalanceSummary e PaymentControl, com seus campos, resumo, ações, mensagens, concorrência, idempotência e confirmações. Modo incorporado do controle só remove moldura/título duplicados; não muda controles ou regras.
- A consulta atual do Balcão comum só libera recebimento em situações autorizadas (como pronto/entregue), além das exceções já existentes para encomendas. A proposta é organização visual, não autorização para receber antes do permitido. Definir preferência não registra dinheiro. Confirmar recebimento continua sendo ação explícita.
- Pago/cancelado conservam consulta financeira/histórica quando houver dados, sem expor novas edições. Pagamento não muda por si só a etapa operacional. Ações de preparo, conferência, entrega, encerramento e Histórico mantêm seus handlers e critérios.
- Manter aparência canônica em dia/noite e leitura nativa, com 44px mínimos nos controles. O HTML aprovado é referência de hierarquia; os valores e estados da aplicação vêm das leituras reais. Não copiar formulários simplificados de correção, cancelamento ou edição do protótipo.

Fontes verificadas: DEC472, OrderSummaryCard, OrderActionsMenu, OrderPaymentDetails, PaymentControl, orderPaymentSection, orderPayment.ts, finance.ts, orderCardHelpers e seus testes. Sem alteração de backend, schema, preços, dados reais, credenciais, staging, commit ou push.
