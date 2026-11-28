# DEC-CATALOGO-482 — expansão junto da identificação

Fonte verificável: screenshot do usuário em C:/Users/aiste/AppData/Local/Temp/codex-clipboard-26c93fb3-959f-46be-a8c4-686c028f9929.jpg. O usuário apontou o espaço vazio entre identificação e itens. A proposta inicial colocava o chevron na extremidade direita da linha de identificação; após a observação de confusão com o menu acima, foi substituída pela proposta de chevron logo após o horário, com respiro, mantendo o menu isolado à direita na primeira linha. Aprovação humana: “otimo, implemete em todos os elegivesi, inclusive delivery, mesas e encomendas.”

## Proposta aprovada e escopo

- Ficha expandida: nome e menu na primeira linha; número, divisória vertical e data/horário factuais na segunda, seguidos imediatamente pelo chevron. Reutilizar OperationalOrderHeading e OrderSummaryCard para todos os consumidores internos, inclusive Balcão, Delivery, filas de Mesas e Encomendas. Não colocar o chevron alinhado embaixo do menu.
- Eliminar a linha exclusiva do chevron e seu espaço vazio. Manter a divisória e o espaçamento compacto existentes antes dos itens. Não reservar uma linha vazia para status ausente; Pago, saldo pendente e diferenças de etapa continuam quando existem, conforme DEC481. Não esconder nem transportar outros comandos de retorno junto do chevron.
- Menu das fichas: sem fundo nem contorno, ícones um pouco mais encorpados (traço canônico 2,5), sem aumentar o tamanho de 20px. Alvos de toque e foco continuam com 44 × 44px. Mesma classe canônica para controles equivalentes. Orientação de cada menu, conteúdo, alertas, permissões e edição permanecem.
- Ficha recolhida: manter posição e composição aprovadas, com chevron junto do valor nos layouts que já usam esse padrão. Não alterar os demais locais de navegação recolhida. Rascunhos continuam sem expansão. Comandas já abertas diretamente não recebem um expansor novo. Sem identificação/data disponível, manter o controle existente em vez de inventar informação.
- Preservar teclado, foco ao expandir/recolher, estado expandido, aria-expanded/controls, bloqueio durante operação, leitura de data/ano, zoom e temas dia/noite. Nenhuma mudança de conteúdo dos itens, total, ações, Histórico, regras de pagamento, etapa ou contadores. Preservar a atualização da ficha retida da DEC480.

## Conferência

Verificar os componentes reais no mobile e desktop e os consumidores Balcão, Delivery, Mesas e Encomendas, incluindo alternância expandir/recolher e menu. Dados de prova em memória; nenhuma gravação em pedido real. Preservar o endereço https://padaria.local:5173/, backend, ambiente, manifesto e worker. Não criar variantes locais para cards equivalentes. Executar npm run guard:all. Sem staging, commit ou push.

Esta decisão altera somente a organização do controle na ficha expandida e o tratamento dos ícones; conserva as demais decisões ativas citadas no contrato.
