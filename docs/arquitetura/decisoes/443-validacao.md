# Validação DEC-CATALOGO-443

Decisões usadas: DEC-CATALOGO-443, DEC-CATALOGO-442 e DEC-CATALOGO-440. Fonte: DEC-CATALOGO-443-fonte.md e contrato comanda-vazia-fechamento-enxuto-443. Linha de base registrada antes das alterações funcionais.

## Resultado

A comanda elegível exibe identificação da mesa, cliente, Sem consumo, Adicionar consumo e Fechar comanda. A única conta vazia da mesa abre diretamente nessa composição; em mesas com várias contas, selecionar a conta vazia abre a mesma tela. Produtos continuam no seletor canônico e na operação de preços existente. Os demais fluxos permanecem preservados.

Fechar comanda chama changeState sem formulário de motivo, bloqueia duplo envio, confirma Comanda fechada e retorna ao mapa após sucesso. O responsável pela confirmação permanece montado durante as atualizações da consulta, evitando perder o aviso na saída da conta. Conflitos e erros não publicam sucesso.

A consulta autorizada fornece a elegibilidade real: aberta, sem cancelamento/saída, sem itens ativos, sem recebimento ou venda financeira. Total zero não basta. A mutação preserva os bloqueios anteriores, versão, autorização, unidade, identidade e idempotência. O estado técnico cancelada/cancelado e o motivo automático Comanda sem consumo foram mantidos. O novo evento comanda_fechada_sem_consumo é apresentado como Fechada sem consumo no histórico existente, com colaborador e horário; registros antigos não são reclassificados.

Fechar uma conta não altera as demais, grupos ou configurações. A mesa só aparece livre quando não restam contas abertas.

## Verificações

- Servidor mesas: 39 testes passaram, incluindo evento único em repetição idempotente, zero com item ativo, proteção de recebimento/venda, conflito concorrente, contas da mesma mesa e mesa agrupada.
- TablesPanel: 28 testes passaram, incluindo composição enxuta, inclusão pelo seletor, confirmação após retorno, conta remanescente, erro, clique repetido e elegibilidade. A primeira tentativa de worker não iniciou no prazo; a execução integral seguinte identificou apenas o mock ResizeObserver ausente no novo teste, corrigido antes da execução final aprovada.
- Presencial: 37 testes passaram, incluindo o novo rótulo do histórico, colaborador, horário e preservação dos registros antigos. Total: 104 testes direcionados.
- TypeScript tsc -b, ESLint dos arquivos alterados e Prettier: passaram.
- Preview 443: componentes reais, dados DEMO identificados e apenas fechamento simulado em memória, com todas as escritas operacionais bloqueadas. Conferidos fechamento direto, confirmação e retorno nos dois temas; Mesa 11 fica livre ao fechar sua única conta; Mesa 12 permanece ocupada com outra conta após fechar somente a vazia; histórico existente mostra Fechada sem consumo, colaborador e horário.
- Mobile 320 px com leitura ampliada: sem transbordamento horizontal nos dois temas; título acompanha escala; ambos os botões têm 44 px de altura. Capturas finais também em 390 px.
- npm run guard:all e conferência final de escopo: resultados em guard-final.log e scope-proof.json no diretório externo de evidências.

## Evidências e limites

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa443: before.json, previous-task.yaml, comanda-sem-consumo-dia-noite.png, fechamento-retorno-dia-noite.png, outra-conta-preservada.png, historico-automatico.png, mobile-320-large.json, mobile-320-large.png, guard-final.log e scope-proof.json.

Preview atualizado: https://padaria.local:5173/.codex/qa/443-mobile.html. O celular autenticado não foi operado remotamente. Nenhuma comanda, pedido, mesa, preço, pagamento ou credencial real foi alterado nos testes; #000007/#000008 permanecem preservados. Sem staging, commit ou push.
