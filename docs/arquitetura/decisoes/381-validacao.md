# Validacao DEC-CATALOGO-381

Escopo: proxima acao da entrega e acerto, Grade/Lista, dia/noite, preservando regras financeiras, acessos e historicos.

## Implementacao

- Botao canonico compartilhado para conferencia, recebimento, saida, entrega, pagamento, volta, acerto e conclusao.
- Cards do Delivery, entregador, entregas do PDV e encomendas prontas compartilham as acoes; fila financeira conserva o caixa autorizado.
- Identificacao da mesma saida por entregador/unidade; volta idempotente com autor, horario e eventos em cada pedido entregue.
- Volta nao confirma pedido ainda em rota. Cancelamentos continuam com o retorno proprio e os ajustes financeiros existentes.
- Pagamento parcial conserva saldo. Conferencia financeira nunca e feita automaticamente. Diferencas e ocorrencias impedem conclusao.
- Novo preparo autorizado invalida a volta anterior no fluxo atual, conservando a evidencia no historico.
- Pedidos antigos finalizados nao sao reabertos, e cestinhas nao foram reintroduzidas.

## Evidencias

Pasta local: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa381.

- visual-proof.json: 216 cenas isoladas, 320/390/1280 px, fontes normal/grande, Grade/Lista, dia/noite, nove etapas, sem overflow ou gravacao no ERP.
- contrast-proof.json: 216 contrastes calculados a partir do CSS renderizado; menor contraste 5,06:1.
- 276 testes aprovados: 57 de entrega/financas/jornada, 135 de interface e 84 de regressao. Relatorios consolidados preservam os arquivos das execucoes originais e substituem somente os resultados dos arquivos revalidados.
- types-status.json e backendTypes-status.json: compilacao TypeScript de frontend e backend aprovada.
- lint-status.json e formatCheck-status.json: ESLint e Prettier aprovados nos arquivos alterados.
- build-status.json: build Vite aprovado. Mantido o aviso de tamanho do bundle existente; nao houve mudanca de dependencias ou configuracao de empacotamento.
- guard-status.json: npm run guard:all aprovado, incluindo decisoes, escopo, linha de base, arquivos protegidos, staging e primitivas visuais.
- source-audit.json: nenhum arquivo protegido ou fora do escopo alterado; branch/HEAD preservados e staging vazio.
- dry-run-proof.json e deploy.log: ativacao somente no backend local http://127.0.0.1:3210, sem exclusao de indices; acrescentados by_courier_return e by_outing.
- activation-proof.json e data-proof.json: copias completas antes/depois em qa334/381-before-data.zip e qa334/381-after-data.zip; 111 tabelas identicas e nenhuma alteracao nos registros, valores, usuarios, permissoes ou arquivos existentes.
- preview-proof.json: desktop http://127.0.0.1:5173 e mobile http://10.1.1.169:5173 respondem HTTP 200; proxy local e modulos atualizados tambem verificados. A validacao visual e funcional foi isolada, sem executar acoes em pedidos reais.

Sem staging, commit, push ou alteracao de usuarios e permissoes reais.
