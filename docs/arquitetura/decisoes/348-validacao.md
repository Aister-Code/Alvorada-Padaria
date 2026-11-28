# Validacao — DEC-CATALOGO-348

Data local: 14/10/2026. Contrato: cards-divisorias-contagem-retiradas-historico-348.

## Decisoes e implementacao

Aplicada DEC-CATALOGO-348, aprovada pelo usuario com "implemente" apos a proposta enumerada de quatro ajustes. Fonte: DEC-CATALOGO-348-fonte.md; captura original preservada em qa348/reference.jpg. Conservadas DEC-CATALOGO-347, DEC-CATALOGO-346, DEC-CATALOGO-345, DEC-CATALOGO-344, DEC-CATALOGO-343, DEC-CATALOGO-341, DEC-CATALOGO-329 e DEC-CATALOGO-334.

1. OperationalOrderFacts reutiliza a divisoria canonica order-card-divider antes dos blocos existentes de telefone e pagamento. Blocos ausentes nao criam linhas vazias; dados, link tel:, metodos, troco, contraste e escala existentes foram preservados.
2. InlineOrderSection apresenta titulo/protocolo Pedido e resumo em dois blocos, com quantidade/palavra inteiras em linha propria. Preservadas contagem fornecida, fontes, ordem/acoes independentes, tamanho de toque, abertura preguiçosa e nome acessivel anterior. Demais secoes conservam resumo inline; recortes sem contagem nao ganham contagem inferida.
3. OrderItemCard evita o titulo redundante Retiradas quando o mesmo grupo ja apresenta o prefixo e os ingredientes retirados. Labels distintos das metades da pizza e Pizza inteira foram preservados, assim como adicionais, composicao, observacoes, quantidade e preco. Recipe, snapshots e regras de preparo permanecem intactos.
4. OrderChangeHistory passa compactHistory explicitamente a Decision. Resultado, solicitante e data/hora ficam visiveis; comparacao de valores aparece somente quando o total mudou. Cada registro reutiliza InlineOrderSection para abrir snapshot de itens/observacoes, motivo e decisao distinta com destaque canonico dia/noite. Acoes pendentes e erros permanecem fora do expansor. A apresentacao integral da tela administrativa continua sendo o default; consultas, permissoes, decide/replay e edicao/feedback347 permanecem intactos.

Os componentes compartilhados propagam os ajustes para as filas internas elegiveis de Delivery/Todos, balcao/mesas, producao, conferencia/cestinhas, entregas e financeiro, incluindo historico no card e no menu de tres pontos. A apresentacao unica de Retiradas alcança tambem os demais resumos que reutilizam OrderItemCard.

Historico exibe dados registrados, sem inferir diff de campos a partir do snapshot resultante, sem reduzir novamente a lista retornada e sem anunciar um total global de registros. Nenhuma alteracao de backend ou operacao comercial real.

## Validacoes

- Vitest direcionado: 145 casos aprovados, zero falhas. Itens/receita/preview 22; fatos/secoes/card/acoes 38; historico/menu/impressao/linhas do tempo 85.
- Regressao com receita real de produto comum: Retiradas uma unica vez e ingrediente intacto. Metades da pizza e Pizza inteira continuam distintas.
- DOM dos fatos: separadores nos blocos presentes, contato/pagamento isolados ou ausentes, link tel:, troco e informacao de pagamento intactos.
- Contagem em dois blocos nas escalas P/M/G sem reducao de fonte ou truncamento, numeral e palavra sem quebra; protocolo, controles independentes, ordem, lazy mount e leitura acessivel preservados.
- Historico com expansoes independentes, conteudo completo somente ao abrir, valores iguais sem comparacao redundante, default administrativo intacto, autorizacao/permissoes e retry com mesmo identificador. Integracao do menu conserva impressao e retornos entre setores.
- Revisao independente comparou com a copia anterior: editor347, consulta do historico, handler de decisao, controles de autorizacao e fila administrativa inalterados. 177 arquivos de backend e 15 arquivos de conexao/feedback347, wrappers, PDV/Mesas e OrderSummaryCard mantiveram hashes anteriores.
- TypeScript, build, ESLint e Prettier: resultados finais em qa348/run-status.json e logs correspondentes.
- Verificacao obrigatoria npm run guard:all: registro em qa348/guard.log e qa348/run-status.json; fechamento exige codigo zero, escopo valido e arquivos protegidos intactos.

## Evidencias e limites

Evidencias em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa348: source-before.json, before-source/, before-current-task.yaml, before-worktree-baseline.json, reference.jpg, items-tests.json, cards-tests.json, history-tests.json, run-status.json e logs de validacao.

Contrato e linha de base foram registrados antes das alteracoes de codigo. A verificacao foi por fonte, DOM e testes; nao foi alegada conferencia visual real em celular ou navegador. Sem alteracao de pedidos reais, banco, permissoes, configuracao de produtos, publicacao HTTPS, staging, commit ou push.
