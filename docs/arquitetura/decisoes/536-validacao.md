# DEC536 — Conferência e validação

- 102 testes direcionados aprovados em nove arquivos: cabeçalho/Home (22), menus (16), aparência (4), pendências (7), seção canônica (1), menu do gerente (1), cabeçalho do gerente (9), preferências de autorização (5) e avisos de cancelamento/devolução (37). Os relatórios iniciais e as repetições após incluir a expansão da fila estão em `qa-navegacao-536`.
- Lint completo dos 35 arquivos de código alterados, usando o auxiliar original, sem exclusões. O auxiliar de formatação não foi modificado após a rejeição da revisão automática. A formatação anterior de WhatsApp, Painel de Pedidos e Estoque foi preservada, aplicando somente os atributos Home.
- TypeScript global: os mesmos 17 erros preexistentes fora do escopo, sem erros novos nos arquivos alterados.
- `npm run guard:all` obrigatório; relatório final `qa-navegacao-536/guard.log`.
- Prévia com componentes reais e dados isolados: ordem Geral/Nesta tela/Alertas, quatro filas de pendências recolhidas com contagens, expansão sem executar ocorrência, Home no Delivery e retorno ao início. Temas e escalas preservados pelos controles compartilhados.
- Sem escrita nos dados da loja, staging, commit ou push. Catálogo público, backend e arquivos protegidos confrontados com a baseline da DEC536; controles da DEC535 arquivados antes do início.
