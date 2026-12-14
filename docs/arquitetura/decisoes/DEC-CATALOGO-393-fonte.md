# DEC-CATALOGO-393 — Nome do entregador na seção e no rodapé

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Pedido explícito desta conversa: “o nome do entregador ainda aparece repetido acima do pedido . deixe só na linha Entregador e acima do cta, pois assim o modo grade mostra o entregador tbm, em todos os elegíveis, dia e noite, mantendo permissões, confirmações e comunicação externa em espera. obs> a escolha do entregador nao deveria ser feita no modulo pronto? pois assim qndo chega no entregador jah tem ele escolhido, se for o caso apenas altera na linha do entregador, o q vc sugere?”

## Evidências locais e alcance

- OrderSummaryCard.tsx:389 apresenta children antes de orderItems; seu rodapé canônico em 576–605 permanece visível com a grade retraída. DispatchRows em DispatchPanel.tsx:861 injeta assignedName nesses children, duplicando o nome no meio do cartão. receiptOnly:417 já mostra o nome junto ao CTA, mas somente em assigned. A seção Entregador usa o nome atual do detalhe quando expandida, conforme DEC392.
- FinanceQueue.tsx:582 injeta assignedName nos children acima de Pedido; há usos de DispatchControl receiptOnly e DeliveryFinanceAction no rodapé, além de cartões concluídos/devolução sem ação. A correção deve preservar a identificação no resumo de grade mesmo quando não há botão ativo. Textos de comanda e devolução que dividem o mesmo children não são nome de entregador e ficam preservados.
- Encomendas em encomendas/page.tsx:499 já usa receiptOnly, sem essa repetição superior. O default do controle deve preservar o nome nesse consumidor e passar a exibi-lo também nas demais situações quando usado sem rótulo do host. Nada será acrescentado a retirada/mesa sem entregador.
- DEC389 já aprovou escolher em Prontos, após Pedido conferido e antes de Encaminhar à entrega. OrderConferenceBoard.tsx:359–371 e 509–529 monta a escolha somente com conferência atual e itens preparados; ação release exige courierReady e envia expectedCourierVersion. A suíte OrderConferenceActions.test.tsx:114–188 verifica a sequência dia/noite, disponibilidade, revisão e autorização. A seleção e a liberação continuam independentes.

## Implementação autorizada

1. Retirar assignedName do corpo acima de Pedido em DispatchRows e FinanceQueue; preservar campos de comanda, devolução, pedido, pagamento e demais fatos.
2. Reutilizar o rodapé canônico de OrderSummaryCard para apresentar uma única identificação acima da ação, em grade retraída/expandida e lista, dia/noite. O campo pode permanecer no rodapé de cartão sem CTA ativo, sem criar botão ou conceder ação. Não criar variante de estilo local equivalente em cada fila.
3. DispatchControl receiptOnly conserva a consulta atual como fonte do nome, inclusive em rota/entregue; seu nome usa o mesmo rótulo canônico do cartão. Hosts fornecem footerLabel somente quando não há esse controle com nome próprio (Caixa, cancelado/devolução ou cartão sem CTA), evitando duplicar texto ou substituir dado atual por uma fotografia antiga da lista. A seção Entregador e seus controles autorizados permanecem; histórico conserva autores e nomes dos eventos.
4. A observação sobre o fluxo será respondida com verificação do comportamento já aprovado: Prontos → Pedido conferido/confirmado → Escolher entregador → Encaminhar à entrega; em Entrega, trocar responsável somente quando permitido. Não alterar nesta correção gates, compatibilidade de pedidos antigos, regras de escolha automática autorizadas, retorno gerencial ou permissões. Não transformar uma pergunta conceitual em migração de dados ou bloqueio novo de pedidos legados.

## Preservação e provas

Nenhuma alteração de handlers, versões, idempotência, motivos, confirmações, autenticação, backend, esquema, dados, usuários ou senhas. Não ativar comunicação externa, push, HTTPS/túnel/hospedagem nem fazer deploy. Sem staging, commit ou push.

Salvar hashes da árvore e cópias dos permitidos antes de editar produto; capturar baseline com DEC393. Validar nome somente na seção/rodapé, ausência de nome no corpo antes de Pedido, resumo de grade sem depender de expansão, casos em rota/entregue/financeiro e cartão sem botão ativo, modos dia/noite. Executar testes de cartão, despacho, finanças, escolha/conferência e consumidores afetados, lint, build e npm run guard:all. Comparar hashes fora do escopo e lógica dos controles; prévia com dados fictícios e transporte isolado.
