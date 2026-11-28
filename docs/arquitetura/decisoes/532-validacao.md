# Validação — DEC-CATALOGO-532

- 315 testes únicos aprovados em 14 arquivos. Relatórios por arquivo em validation-summary.json, nas evidências externas. As execuções finais substituem somente as suítes repetidas.
- Conferência antiga e preparo em papel; versões, impedimentos, escolha de entregador, permissão, tentativas repetidas e histórico preservados.
- Retorno factual testado em Delivery, Balcão, Mesas e Encomendas; consulta não altera etapa nem valores.
- Checklist por item: exige quadrado, impede conclusão após alteração/perda de permissão, confirma uma única vez e encaminha o pedido exato.
- Visual real em banco isolado: ficha antiga em Delivery com CTAs lado a lado, mobile dia e desktop noite ampliado; problema objetivo, checklist e conclusão retornando à ficha nativa expandida pelo cliente. Nenhum pedido real foi alterado nesses testes.
- Lint dos arquivos alterados aprovado. Tipos globais: permanecem 17 diagnósticos anteriores em testes protegidos (CounterOrderPayment, finance, ItemPaymentSelector, OrderChangeReview e OrderChanges); não foi declarado build global aprovado.
- npm run guard:all executado com o runtime npm local; saída final nas evidências. Arquivos protegidos e staging verificados pelo guard.
- Publicação somente no backend local 127.0.0.1:3210; conferir deploy.log para resultado. Frontend do atalho permanece no endereço local já configurado. Sem commit ou push.

Evidências: qa-conferencia-532/mobile-checklist.png, mobile-return.png e desktop-night.png no diretório durável da conversa.
