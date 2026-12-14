# DEC-CATALOGO-349 — Atualizacao expansivel e capsula da fila ativa

Status: approved_later. Aprovacao: 14/10/2026.

## Pedido e aprovacao

O usuario pediu: "o chevron de expansao da atualizacao do pedido deve ficar do lado direito superior de pedido atualizado, assim fica mais clean"; e que "recebidos, abaixo de delivery, no cabecalho" tivesse destaque em caixinha colorida para leitura com pressa, incluindo os demais setores.

A proposta aprovada enumerou: chevron na propria linha Pedido atualizado, titulo a esquerda e controle no extremo superior direito; autor e hora abaixo sempre visiveis; eliminar Ver alteracao, detalhes no mesmo registro, expansao individual e destaque existente; titulo e detalhes vinculados ao mesmo registro para evitar repetir a mesma alteracao. Capsula Recebidos e contagem abaixo de Delivery, negrito, fundo pessego/texto escuro dia e terracota/texto claro noite, mesmo padrao para todas filas, icone de selecao e alerta existentes preservados. Elegiveis compartilhados Delivery, balcao/mesas e entregas; demais cabecalhos com fila ou selecao factual existente. O usuario respondeu "excelente, implemetne".

Esta aprovacao autoriza registrar contrato/linha de base e implementar os dois ajustes estritos. Preservar fontes/contagens/estados/seletores, autorizacoes, consultas validas, dados, precos, chat, impressao, configuracoes, cliente publico, historico financeiro e callbacks comerciais. Sem backend, schema, dados reais, publicacao HTTPS, staging, commit ou push.

## Evidencias e arquitetura factual

- OrderChanges.tsx:820-845 tem Ver alteracao abaixo do status/autor em compactHistory; a leitura administrativa default e as acoes pendentes sao comuns e devem continuar intactas. InlineOrderSection oferece expansor/destaque canonicos. Acrescentar suporte canonico para titulo, metadados visiveis e chevron superior direito, sem criar controle local equivalente nem nova linha Ver alteracao.
- OrderTracking.tsx:778-897 apresenta eventos paginados, e :1029-1042 mostra tambem OrderChangeHistory, causando duas apresentacoes da mesma alteracao. operatorTimeline em tracking.ts:737-757 retorna todas approved+decided antes de aceite; :804-838 as insere na pagina terminal apos aceite, key=change._id e kind changed/cancelled. changes.detail:471-477 retorna ultimas cem alteracoes, incluindo pendentes/recusadas. Associar somente por ID e estado factual; nunca por nome/hora.
- Um reader interno compartilhado conserva uma consulta de changes.detail, fornece dataset aos eventos e renderer puro do registro. Cada evento correspondente recebe detalhes na propria posicao. Eventos sem snapshot entre os cem continuam sua linha factual. Registros pending/rejected e approved sem decided permanecem em leitura suplementar com controles; approved+decided sao representados exclusivamente na paginacao existente (Carregar mais). Reader isolado nos demais setores conserva todos os registros retornados. Nenhum filtro de eventos pelo limite cem nem diff inferido. CustomerAdjustment/CustomerEvents publicos sao independentes e permanecem inalterados.
- OperationalQueuePicker.tsx:67-78 ja possui subtitulo com label/count e descricao acessivel, e :199-224 mantem alerta no ListFilter. Alterar somente apresentacao do subtitulo para componente canonico de capsula. Contagem null/undefined/carregando nao vira zero. Consumidores verificados: catalog-reception/page:210, presencial/page:227, DispatchPage:135 e DispatchPanel:983.
- ProductionBoard.tsx:77-113 tem posto selecionado via stationNames e alternancia Pedidos/Cestinhas na separacao. Mostrar apenas nome/visao factual existente no header, mantendo controles.
- OrderConferenceBoard.tsx:76/122-141 tem fila/historico; BasketQueue.tsx:43/47-77 tem pendentes/recebidas. Capsula na faixa local correspondente; nao elevar estado dos filhos nem fabricar totais.
- FinanceQueue.tsx:108-126 possui etapa titles[view] no proprio header. Destacar a etapa existente com a capsula (sem repetir o mesmo titulo), preservando header oculto quando parentQueueScope existe e chat existente. Esse componente atende Caixa/financeiro; o header externo Caixa e suas funcoes estaticas nao ganham segunda capsula repetida.
- CatalogWorkPanel, PresencialWorkPanel e BasketReceivingPage possuem titulos/origens estaticos, sem fila propria: protegidos. Fora dos elegiveis para inventar subtitulos ou contagens.

## Validacao

Testar expansao isolada no topo por registro, autor/hora reais, origem/composicao/observacao preservadas, permissoes/acoes/replay, default administrativo, vinculo por ID, dados indisponiveis e fora dos cem, paginacao terminal e ausencia de duplicidade. Testar capsula compartilhada nos dois temas/escalas, labels/contagens longos completos, zero factual versus carregamento/sem contagem, alertas/foco/chat/selecao e todos os quatro leitores de selecao adicionais, sem estados novos. Executar tipos/build/lint/format pertinentes e npm run guard:all. Sem conferencia visual real alegada.
