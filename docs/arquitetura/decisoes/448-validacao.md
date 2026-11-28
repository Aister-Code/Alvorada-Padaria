# DEC448 — Validação

Decisões: DEC-CATALOGO-448, mantendo DEC447 e DEC446. Evidências desta tarefa em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa448-implementation/`.

- 40 testes passaram em 9 arquivos: seleção e cadastro reais do PDV, preservação de produto/quantidade ainda em lançamento, abertura com o cliente escolhido, troca após abertura, tentativa com a mesma identidade após falha, cadastro/endereço opcional, regressão do seletor, novo pedido, encomendas e backend de clientes. O backend verifica isolamento por unidade/sessão, concorrência, versão do cadastro, ciclo de vida, itens encaminhados, replay sem duplicar histórico, atualização de nome no mesmo cadastro, preservação exata de itens e valores, e limpeza do destino de outra pessoa no Delivery.
- TypeScript (`tsc -b`) e ESLint dos arquivos de código alterados passaram.
- A primeira execução fria teve um timeout de inicialização do worker e um seletor de teste ambíguo para valores repetidos. O seletor foi corrigido; a execução final completa passou sem erros (`tests-final.log`).
- Preview real isolado `.codex/qa/448-mobile.html?frame=day`: cadastro de cliente demonstrativo com endereço completo e localização confirmada; seleção antes do primeiro item; lançamento de 15 pães; troca de cliente com as mesmas 15 unidades e R$ 15,00; mudança de tema e nova troca, preservando o cupom. A interface foi inspecionada com largura de 304 px, sem overflow horizontal. As regras de CPF existentes foram preservadas.
- Endereço permanece opcional no cadastro do atendimento. Os fluxos existentes continuam exigindo destino em Delivery e encomendas com entrega, e mantêm a retirada sem endereço obrigatório. Cadastro de cliente não equivale a informar automaticamente o destino do pedido.
- Funções sincronizadas somente com o backend local `http://127.0.0.1:3210`, sem mudança de índices e sem executar mutações sobre atendimentos reais. `.env.local` permaneceu idêntico byte a byte (`backend-sync-result.json`).
- Checagem de formatação, guard obrigatório e comparação final de escopo são registradas em `format-final.log`, `guard-final.log` e `final-scope.json` após o fechamento.

Preview usa componentes reais com dados locais claramente identificados como demonstrativos. Não foi feito commit, push, staging ou alteração de credenciais.
