# DEC-ERP-698 — Checkpoint Git da base auditada da Matriz

O usuário autorizou nesta conversa o registro da decisão, a atualização do contrato e da linha de base, o ajuste do `.gitignore` e a preparação do staging para o checkpoint da branch `feature/m005-caixa`. Solicitou executar pessoalmente o commit e o push, depois de receber os comandos.

O checkpoint parte de `3f15be8`. Incluir código e configuração necessários à reconstrução, lockfiles, ativos utilizados, decisões e evidências verificáveis. Preservar as fixtures em `.codex/qa` usadas por `convex/venda/resumeDraft.test.ts`, `convex/venda/draftContinuation.test.ts` e `src/pages/catalog/_components/OperationalSaleEntry.test.tsx`. Excluir credenciais, bancos locais e arquivos auxiliares, saídas de build e cobertura e artefatos de QA sem referência. Conferir a relação final em `checkpoint-matriz.arquivos`, mantida localmente.

Executar os guards com o staging vazio. Depois do staging, comparar a lista com o índice e verificar o conteúdo candidato a commit. Usar a mensagem solicitada `checkpoint: base auditada com 219 testes passando antes dos modulos finais`. Os 219 testes referem-se ao recorte da auditoria. As cinco falhas de Acerto e retorno reproduzidas na linha de base continuam no checklist P0 da Matriz.
