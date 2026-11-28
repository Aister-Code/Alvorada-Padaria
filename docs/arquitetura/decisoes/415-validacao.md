# DEC-CATALOGO-415 — Pedidos regularizados em Prontos

Data: 20/10/2026. Decisões usadas: DEC-CATALOGO-415, DEC-CATALOGO-413, DEC-CATALOGO-414 e DEC-CATALOGO-389.

## Resultado executado

Regularização administrativa autorizada aplicada exclusivamente no backend local http://127.0.0.1:3210 aos cinco pedidos do catálogo Matriz. Consulta factual após execução confirmou stage=ready e readyForCourierChoice=true para todos:

| Pedido | Versão da conferência antes → depois | Etapa final |
| --- | --- | --- |
| #000002 | 6 → 7 | Prontos |
| #000003 | 2 → 3 | Prontos |
| #000004 | 2 → 3 | Prontos |
| #000005 | 2 → 3 | Prontos |
| #000006 | 3 → 4 | Prontos |

A liberação atual foi retirada. A confirmação usa o fato de conferência existente, conservando seu autor/horário originais. readyRegularization arquiva DEC415, horário administrativo, versão/updatedAt/liberação anteriores e a confirmação anterior do #000006. Histórico compartilhado acrescenta Regularizado em Prontos, sem atribuir a regularização a um operador. Eventos anteriores não foram reescritos.

Nenhum entregador foi escolhido e nenhum recebimento/recusa foi simulado nos pedidos reais. A operação normal agora usa o controle canônico de escolha em Prontos e novo encaminhamento; na Entrega, Conferido → Recebido / Não recebido de DEC414. Permissões, posse, validações e componentes dia/noite permanecem.

## Implementação e validações

- Operação exclusivamente interna e administrativa, restrita por unidade/protocolos. Prévia somente leitura; ticket de versão e SHA-256 da revisão; validação do lote completo e commit atômico. Cancelamento, serviço, entregador existente, revisão divergente, preparo incompleto, impedimento ou correção ativa impedem a execução. Não há controle novo na Entrega nem migração automática ao abrir a aplicação.
- Repetição real após aplicar retornou alreadyRegularized=true para os cinco, sem escrita adicional. Testes também repetem após recebimento e após recusa: a operação não reabre pedidos que já progrediram.
- **64 testes aprovados, zero falhas**, em cinco suítes: regularização (10), recebimento/recusa backend (7), conferência simplificada (21), controle de recebimento UI (6) e ações canônicas de conferência (20). Estes controles incluem cobertura dia/noite. Nova suíte final de 10 testes novamente aprovada após ampliar a verificação da prévia e do arquivo da confirmação anterior.
- Lote incompleto/repetido/fora do alcance negado; conflito no último item não grava os anteriores. Preservação de documentos/eventos, idempotência, escolha em Prontos sem liberação antecipada e ambos os caminhos posteriores de recebimento exercitados em convex-test.
- TypeScript estrito do módulo novo e seu teste, build da aplicação, ESLint e Prettier: aprovados. Build conservou os avisos existentes de dependência/tamanho do bundle.
- npm run guard:all aprovado antes da ativação e no fechamento. Prova de escopo compara com a baseline anterior: somente arquivos permitidos, staging vazio e branch/HEAD preservados.

## Backup, ativação e auditoria

Backup SQLite consistente anterior: 98.140.160 bytes; backup posterior: 98.328.576 bytes; ambos com integrity_check=ok. Dry run e ativação local com exit 0; codegen desativado, nenhum índice/tabela removido e configuração privada/env/gerados inalterados. Arquivo temporário de credencial removido.

A auditoria resolve os IDs das tabelas da aplicação a partir dos metadados SQLite e das tabelas declaradas no schema; exclui apenas metadados técnicos da implantação. Antes de executar o lote, os **997 documentos da aplicação** estavam idênticos ao backup, incluindo os 14 operadores. Após aplicar e repetir, o total permanece 997: **exatamente cinco orderConferences alteradas**, nenhuma alteração inesperada, operadores e todos os eventos históricos idênticos, integridade ok. Cada alteração conserva os demais campos e arquiva os fatos/versões anteriores. Nenhum outro pedido, item, valor, mídia, usuário ou permissão mudou.

Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa415: baseline before.json e cópias before/, backup-before.sqlite3 e backup-proof.json, tests.json/tests-final.json, typecheck.log, build.log, lint-final.log, format.log, dry-run/activation proofs, preview.json, apply-result.json, after-preview.json, idempotency-proof.json, data-proof-unchanged.json/data-proof-applied.json, guard e scope-proof.json. Backups e credenciais não são anexados ao repositório.

Não houve teste físico no celular. A etapa real foi conferida por consulta ao backend local; a operação posterior completa foi testada em dados isolados. Sem staging, commit ou push Git, alteração de operadores ou comunicação externa.
