# DEC-CATALOGO-472 — ficha limpa do Balcão

Fonte humana: “excelente, implemente essa ficha do Balcão em todos os elegíveis, com itens visíveis e menu único, mantendo as regras e o padrão aprovado em dia e noite. mostre o resultado no mobile”.

Proposta aprovada: 472-proposta-aprovada.html, cópia integral do Visualize balcao-ficha-limpa.html apresentado no turno anterior. Referência do problema: screenshot codex-clipboard-fd9b8590-68f4-40e8-a65f-11242ed8ba82.jpg da conversa.

- Estender ao Balcão a hierarquia canônica da ficha de DEC452: identificação única, número e horário com divisória vertical, itens imediatamente visíveis na primeira abertura, quantidade/nome/subtotal e observações úteis sem receitas completas, total e ação principal abaixo. A expansão do cartão continua disponível para acompanhamento da fila.
- Um único menu de ações do pedido com edição, correção, troca, retorno e cancelamento conforme disponibilidade real. Impressão compacta direta e Adicionar itens contextual; histórico em acesso único separado. Preservar permissões, razões, confirmações, concorrência, idempotência e pendências.
- Toque no item reutiliza edição canônica preenchida; produtos configurados abrem opções existentes. Adicionar usa busca canônica. A confirmação abre a revisão nativa do PDV e só a confirmação explícita existente envia à produção; preservar ações de preparo/conferência/serviço por etapa.
- Pagamento compacto factual com detalhe e edição contextuais; endereço/entrega apenas quando aplicáveis, sem seções vazias. Manter fatos de contato, financeiro e histórico. Nunca inferir pagamento nem conclusão.
- Aplicar aos pedidos de Balcão não classificados como mesa em suas filas e Histórico; pagos/cancelados mantêm consulta histórica sem novas edições. Rascunhos conservam DEC471, fora da nova ficha. Mesas e outros módulos conservam apresentações anteriores.
- Reutilizar OrderSummaryCard, InlineOrderSection, OperationalSaleReceipt, OrderActionsMenu, OrderChangeEditor, OperationalOrderFacts, OrderReview/VendaPage, botões, diálogos e tokens canônicos. Modos dia/noite e escala nativa, controles de ao menos 44px. Sem mudanças de regras de backend.

Os dados do HTML são ilustrativos; usar dados reais e ações elegíveis, sem implementar formulários genéricos não acessíveis do protótipo. A nova decisão substitui somente o posicionamento sobreposto no Balcão de decisões anteriores; não revoga restrições operacionais.
