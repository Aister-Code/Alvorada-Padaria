# DEC-CATALOGO-350 — validacao dos oito pontos de cancelamento

Data: 2026-10-14T18:53:48.105Z. Decisao aprovada em DEC-CATALOGO-350-fonte.md e pizza.yaml; contrato .codex/current-task.yaml. Mantidas DEC349,348,347,346,345,344,343,341,329 e334, sem staging, commit ou push.

## Resultado implementado

1. Principal gerencial: Pendencias / Cancelamentos com contador factual de todos os cancelAll pendentes; Delivery, retirada, Balcao e Mesas na mesma fila Matriz ja autorizada.
2. Aviso Analisar em todo ERP autenticado gerencial, inclusive Central, edicao e Ajuda, reutilizando a apresentacao dentro do escopo modal ativo e reservando altura, sem outra consulta no portal.
3. Persiste ao abrir, ler, navegar, recarregar e falhar. Nao oferece Ciente/X. Somente snapshot factual zero apos decisao encerra. Retry canonico dentro do slot ativo; preserva contador e rascunho.
4. Central projeta cancellation:<changeId> a partir do registro original em Pedidos e atendimento. Leitura, assumir, arquivar e ciencia nao decidem essa origem; generic respond/ack rejeitam esse uso. Fontes antigas conservadas.
5. Analise mostra protocolo, cliente, origem, valor original, solicitante, horario, motivo e produtos originais expansiveis (before registrado, sem reprecificar pelo catalogo). Legado invalido informa indisponibilidade. Botoes contextuais reaproveitam Decision existente.
6. Aprovar/recusar reutiliza operations.changes.decide protegido: papel/unidade/estado/versao/fingerprint/nonce e replay mantidos, inclusive concorrencia. Falha conserva pendencia. Apenas leitura/contador novos; nenhuma alteracao de schema, privilegio ou outra mutacao comercial.
7. Pendentes/Aprovados/Recusados consultam o estado real; autor, hora e nota factuais no mesmo registro/historico, sem mensagem/tarefa duplicada. Detail por ID nao depende dos ultimos cem.
8. DNA canônico nos temas dia/noite, controles compartilhados, dimensoes sem cancelamento preservadas. Portais filhos usam container do pai; focos, filtros, Ajuda, drafts e viewport de teclado protegidos por regressoes.

## Verificacoes executadas

- backend: 97/97 testes, zero falhas.
- queue: 54/54 testes, zero falhas.
- central: 69/69 testes, zero falhas.
- notice: 96/96 testes, zero falhas.
- portals: 36/36 testes, zero falhas.
- history: 66/66 testes, zero falhas.
- Total: 418 testes aprovados. Banco ficticio nos testes comerciais; nenhum pedido real solicitado, aprovado, recusado ou editado em QA.
- tsc -b, tipos backend separados, vite build, ESLint e Prettier: exit0.
- npm run guard:all: exit0 antes da ativacao e repetido no fechamento; sem decisao superseded, delta protegido, staging ou arquivo fora do contrato.
- Auditoria final compara baseline inicial (1462 entradas), fases intermediarias preservadas e todas as copias source-before. Zero arquivo protegido/externo ou copia original invalida. Primitivos foram liberados/documentados ANTES das edicoes; necessario para preservar foco/CTAs sob aviso, sem funcionalidade nova.

## Ativacao exclusivamente local

- Alvo fixo http://127.0.0.1:3210; backups completos do banco e armazenamento antes/depois na pasta qa334 previamente autorizada em DEC334: 350-before-data.zip e350-after-data.zip. Logs e provas qa350, credenciais filtradas e env temporario removido.
- Dry-run exit0 com marcador exato No indexes are deleted by this push; deploy local --codegen disable --typecheck disable apos validacao separada. Nenhuma publicacao HTTPS/cloud.
- Schema, .env.local, configuracao local, convex.json e arquivos gerados preservados por hashes.
- Comparacao das exportacoes: 1017 documentos antes e 1017 depois; documentos inalterados, 210 tabelas. Todo conteudo exportado identico.
- Tres endpoints instalados: snapshot/list rejeitam credencial ficticia; detail rejeita argumento ID ficticio malformado. Autenticacao do detail validada no fakeDB, nao alegada pela prova de ID malformado. Zero application mutations.
- HTTP do preview e modulos alterados 200. Sem navegacao por contorno da politica de URL do browser. Testes DOM/foco/temas nao substituem conferência visual no aparelho fisico; essa inspecao nao foi feita neste fechamento.

## Evidencias

QA local: C:\Users\aiste\.codex\visualizations\2026\10\03\01a10295-f249-7651-98a5-df29658498b8\qa350. run-status.json, seis relatórios *-tests.json, logs de tipos/build/lint/format/guard, final-audit.json, initial-task-baseline.json, fases preservadas, source-before.json, dry-run-proof.json, activation-proof.json, export-comparison.json e endpoint-proof.json.

Durante uma leitura de verificacao, um comando do subagente exibiu credenciais do backend local por engano. Nao houve envio externo. Nao foram repetidas nos logs de ativacao; configuracao protegida e inalterada. Nenhuma rotacao foi realizada nesta tarefa.
