# Validação — DEC-CATALOGO-409

Data: 20/10/2026. Decisões utilizadas: DEC-CATALOGO-409, DEC-CATALOGO-408 e DEC-CATALOGO-407.

## Resultado

Problema e solução exibem Salvando… durante a operação. Somente após resposta bem-sucedida, publicam a confirmação canônica, fecham a edição e recolhem o cartão em grade ou a seção Entregador em lista. A confirmação permanece no canal global após desmontar os detalhes. Falhas conservam texto/rascunhos e permitem repetir a mesma operação idempotente. O servidor e os comandos de etapa não foram alterados.

Expandir/recolher, voltar, fechar, editar e retornar etapa/preparo usam o controle contextual compartilhado: musgo #E8EDDF de dia, cinza #363B3A com ícone #D7DEDB à noite. Chevron de seção usa a mesma superfície de 44px nos dois estados. Preservados CTA principal coral, permissões, alertas de motivo e transporte de mídia.

## Verificações executadas

- 286 casos distintos das oito suítes relacionadas validados, contando as reexecuções finais: frontend dispatch 87, InlineOrderSection 16, OrderSummaryCard 19, OrderActionsMenu 76, ItemPreparationReturn 16, feedback global 15, dispatch servidor 35 e mídia servidor 22.
- Nove cenários DEC409 cobrem problema/solução, grade/lista, dia/noite, atualização da assinatura antes da confirmação HTTP, fechamento só após sucesso, persistência do problema, ausência de comando de avanço e nova tentativa após falha com mesmo operationId.
- Na rodada paralela, um teste antigo de busca do servidor excedeu cinco segundos; a suíte isolada passou nos 35 casos. A revisão final do teste de salvamento ajustou a consulta ao alerta para distinguir o problema do resumo do cartão; os nove casos passaram. Sem alteração no backend.
- npm run build passou (tipos e produção); ESLint e Prettier dos arquivos alterados passaram. Avisos existentes de tamanho de bundle/anotações de dependências não impediram o build.
- npm run guard:all passou; executar novamente após este registro. Baseline e auditoria confirmam apenas allowed_files, nenhum protegido modificado nesta tarefa, staging vazio, branch e HEAD preservados.
- Revisão visual em prévia isolada com componentes canônicos e dados fictícios, região de 360px: musgo de dia e cinza à noite; capturas day.png/night.png em %LOCALAPPDATA%/AlvoradaERP/qa409. A prévia visual não grava pedidos e não substitui os testes integrados do fluxo.
- HTTPS padaria.local:5173 respondeu 200 com musgo e novo fechamento presentes nos módulos servidos ao mobile. Nenhum pedido real, upload real, permissão ou dado operacional foi alterado. Sem staging, commit ou push.

## Evidências locais

%LOCALAPPDATA%/AlvoradaERP/qa409: before.json, scope-proof.json, tests.json, regression.json, final-dispatch.json, final-409.json, server-retry.json, build.log, lint.log, format.log, guards.log, mobile-health.json e capturas. Os relatórios intermediários de falhas foram conservados e são supersedidos pelos resultados finais descritos acima.
