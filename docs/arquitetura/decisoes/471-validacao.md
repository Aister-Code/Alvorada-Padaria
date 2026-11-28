# DEC-CATALOGO-471 — retomada direta e encerramento confirmado

Decisões usadas: DEC-CATALOGO-471, DEC-CATALOGO-470, DEC-CATALOGO-469 e DEC-CATALOGO-468. [Fonte humana e limites](DEC-CATALOGO-471-fonte.md).

## Implementação

O cartão canônico de rascunho tem somente o botão contextual de Retomar pedido, com ícone direcional e identificação acessível. Não expande nem monta os detalhes e ferramentas secundárias. Pedidos com itens e registros encerrados preservam a expansão anterior. Borda âmbar, rótulo no preço e cabeçalho compacto de DEC470 permanecem.

A consulta autenticada venda/cart:resumeTarget valida unidade, estado e ausência de itens positivos e resolve o pedido original para o PDV nativo ou a comanda vinculada. Não cria nem altera pedidos. Uma leitura de roteamento por abertura é conservada enquanto os editores nativos acompanham seus próprios dados em tempo real; incluir o primeiro item não desmonta a edição nem envia ao preparo.

VendaPage aceita o pedido factual inicial, preservando número, cliente, origem e modalidade. Usa a mesma inclusão configurada, cupom, revisão e confirmação existentes. Encerrar rascunho abre o diálogo aprovado e usa cart.cancel com snapshot e identidade da operação; Voltar não grava. Somente retomadas aguardam a leitura inicial para liberar a busca, preservando o foco do início rápido de pedidos novos.

Mesas abre TablesPanel diretamente na comanda de origem. Rascunhos vazios pedem a mesma confirmação antes de mesas.changeState, conservando versão, idempotência e as restrições financeiras existentes. Comandas não classificadas como rascunho mantêm o fluxo anterior de fechamento.

Registros encerrados continuam no Histórico. Uma leitura factual paymentAvailable evita montar controle financeiro inexistente em pedidos cancelados sem orderFinancialRecord. Registros financeiros existentes mantêm o controle; a consulta de fatos e eventos não é ocultada por finance_unavailable.

## Validação

Rodada final completa: **175 testes aprovados em nove suítes**, sem falhas. Primeira rodada: 139 testes aprovados nas seis suítes centrais. Rechecagem dirigida de Mesas: três cenários aprovados, incluindo Voltar sem gravação. Regressão adicional identificou perda de foco causada por bloqueio de carregamento fora da retomada; o bloqueio foi limitado ao pedido inicial retomado e os três cenários de início rápido voltaram a passar. TypeScript, ESLint e **npm run guard:all** finais passaram, incluindo escopo, decisões, fontes, arquivos protegidos e staging vazio. [Auditoria](471-auditoria.json).

Os testes cobrem PDV e Mesas, gerente/atendente/caixa, origem autenticada sem gravação, troca de sessão, confirmação, retorno, inclusão no mesmo pedido, retentativa de rede, snapshot/versão antigos, pedidos pagos/cancelados/encaminhados, histórico preservado e apresentação sem expansão dos rascunhos.

Backend local existente em http://127.0.0.1:3210 atualizado com as consultas finais; schema validado, sem remoção de índices ou geração de código. Nenhuma mutation de atendimento real executada.

Conferência real em 360 × 800 px: cartão sem expansão nem cancelamento secundário; retomada do #000025/Aister no PDV e na Mesa 01 vinculada; confirmação com o texto aprovado; Voltar conserva o rascunho; encerrar retorna ao Histórico. Após encerrar a comanda, foi possível expandir o registro e consultar “Pedido aberto” e “Fechada sem consumo”, com autoria, sem erro financeiro ou de console. Capturas 01–07 e a árvore acessível do histórico estão no diretório de evidências.

Prévia real em https://padaria.local:5198/.codex/qa/471-mobile.html. Mesas: mesmo endereço com `?origin=table`. Componentes e funções reais em convex-test em memória por sessão, com whitelist de escritas; não representa pedidos da loja. O servidor anterior 5197 foi preservado.

Linha de base de 2115 entradas preservada, inclusive a ampliação para presencial.ts, cuja fonte foi comparada por hash antes de entrar no escopo. Fontes e relatórios anteriores mantidos. Sem staging, commit ou push.

Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-retomar-471`.
