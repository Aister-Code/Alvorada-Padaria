# DEC-CATALOGO-540 — Transição entre filas e conferentes

Status: aprovado pelo usuário em 02/11/2026, conversa desta tarefa.

## Fonte verificável

O usuário relatou: “apareceu a mensagem confirmando que havia sido enviado para entrega, mas a tela nao foi para a tela de entrega, nem ficou vazio o modulo”. Perguntou pelo CTA de Em preparo para Prontos e confirmou o fluxo do entregador: itens prontos, conferência e depois saída para entrega.

Aprovou mostrar na ficha retraída quem conferiu, abaixo do número do pedido, assim como na expandida, e usar o mesmo checklist visual de Em preparo na conferência. Autorizou: “implemente todos os ajustes que discutimos aqui”.

Autorização específica: “Autorizar contrato e baseline da DEC540”, incluindo transições, contadores, CTAs, conferentes, componentes, navegação, projeções/backend, testes e evidências. Preservar DEC539, permissões, pagamentos e comandas abertas. Sem commit ou push.

## Regras aprovadas

1. Pedido sai da fila após transição confirmada. Contadores refletem os fatos persistidos.
2. Se restam pedidos, permanecer na fila de origem. Quando ela zera, abrir a etapa real de destino somente quando disponível ao operador, expandir o pedido enviado e alinhá-lo pelo nome do cliente com os dois pulsos existentes.
3. Sem acesso ao destino, manter a origem e informar conclusão; nunca abrir a Central Administrativa automaticamente.
4. Delivery: Em preparo → **Enviar para conferência** → Prontos. Conferência independente pelo recebedor, com checklist inicialmente desmarcado. **Liberar para entrega** respeita entregador, permissões, troco e impedimentos existentes.
5. Mostrar conferente real: **Preparo conferido · ID | Nome**, **Conferido · ID | Nome** e **Aguardando conferência** enquanto pendente. Não inferir identidade a partir de atendente ou preparador escolhido.
6. Aplicar aos caminhos compartilhados elegíveis de Delivery, Balcão, Mesas e Encomendas. A comanda de Mesas continua aberta; avançar pedido não encerra consumo.
7. Preservar hierarquia, personalizações, margens, controles canônicos e dia/noite da DEC539. Nenhuma alteração de valores ou permissões.

## Complemento de correção — 03/11/2026

O usuário apresentou `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-493687c1-a9ee-41f1-9e27-771a94613a72.jpg`: após liberar o pedido #000001, a ficha permanecia em Prontos com “Aguardando conferência”, sem o CTA de liberação. Confirmou: “ajuste entao, por gentileza”.

A correção permanece na DEC540: integrar a liberação anterior ao mesmo tratamento de transição e repassar os dados atuais da ficha selecionada a todas as páginas da fila, inclusive a paginação e a continuação dos pedidos do PDV. Manter a tela de origem enquanto existirem outros pedidos; quando ela zerar, abrir o destino autorizado. Não alterar ou reenviar pedidos reais durante a validação.

Contrato e baseline da DEC540 permanecem intactos. A linha de base complementar e as cópias dos arquivos antes deste reparo estão na pasta externa `qa-ficha-540/legacy-followup`.
