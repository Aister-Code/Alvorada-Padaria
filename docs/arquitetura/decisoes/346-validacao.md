# Validacao — DEC-CATALOGO-346

Data: 13/10/2026. Contrato: remover-atalhos-duplicados-ficha-produto-346.

## Correcao restrita

Removidos somente os dois props headerActions/actions enviados por OrderChanges a OrderConfiguredItemEditor. Isso retira o menu de solicitacao de cancelamento e o botao Adicionar produto da ficha de edicao dos produtos comuns e das pizzas simples/duplas. A fonte de runtime possui apenas doze linhas removidas.

Mantidos adicionar/editar na linha Pedido, cancelamento no menu de tres pontos do card do pedido, acoes do editor geral de pedidos e entrada direta de inclusao. Mantidos salvar/solicitar conforme autorizacao existente, voltar, quantidade, configuracao, observacoes, preco, Ajuda do rodape, historico e autorizacoes posteriores.

A mesma chamada compartilhada atende os elegiveis internos Delivery/Todos, balcao/mesas, entregas, financeiro e producao quando os acessos comerciais existentes permitem. Dia/noite e mobile/desktop usam a mesma correcao; Conferencia com commercialActions=false nao recebe novos acessos. Nenhuma alteracao de backend, permissoes ou dados reais.

Decisao aplicada: DEC-CATALOGO-346. Conservadas DEC-CATALOGO-345, DEC-CATALOGO-344, DEC-CATALOGO-343 e DEC-CATALOGO-341. A fonte direta da nova decisao substitui somente os atalhos duplicados da ficha de produto.

## Validacoes executadas

- Vitest serial: 78 casos aprovados, zero falhas. OrderChanges 36; OrderActionsMenu 27; OrderSectionActions 7; OrderConfiguredItemEditor 8.
- Novos cenarios de ausencia dos dois controles na ficha, com salvamento direto e salvamento sujeito a autorizacao. Mock renderiza tambem headerActions para detectar a regressao; entrada/voltar nao gravam, salvar conserva configuracao completa e nao adiciona itens.
- Casos existentes preservam inclusao pelo pedido, cancelamento/retorno, selecao de item, configuracao, replay, conflito, autorizacao e fechamento apos persistencia.
- TypeScript tsc -b: codigo de saida 0.
- ESLint e Prettier dos dois arquivos alterados: codigos de saida 0.
- Verificacao obrigatoria npm run guard:all: resultado final registrado em qa346/run-status.json e qa346/guard.log.
- SHA256 de OrderActionsMenu, OrderSectionActions, OrderConfiguredItemEditor, ProductSheet e PizzaBuilder identicos a linha de base346.
- Modulo atualizado OrderChanges servido pelo preview local com HTTP200. Sem reinicio ou atualizacao de backend/banco. Verificacao feita por fonte/DOM/tipos; sem alegar conferencia visual real em dispositivo.

Sem staging, commit, push, publicacao HTTPS, mensagens enviadas ou operacoes comerciais reais.

## Evidencias locais

- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa346/before-source/OrderChanges.tsx
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa346/source-before.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa346/tests.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa346/run-status.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa346/guard.log
