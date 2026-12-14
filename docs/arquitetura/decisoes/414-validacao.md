# DEC-CATALOGO-414 — Conferido, recebimento e recusa

Data: 20/10/2026. Decisões usadas: DEC-CATALOGO-414, DEC-CATALOGO-413, DEC-CATALOGO-397, DEC-CATALOGO-395 e DEC-CATALOGO-411.

## Resultado implementado

O componente canônico DispatchReceiptControl separa Conferido de Recebido / Não recebido em todos os consumidores de DispatchControl, incluindo cartões, detalhes e financeiro, grade/lista e dia/noite. Usa os controles e temas existentes. A primeira confirmação registra somente a conferência; a saída continua bloqueada até Recebido. Não há alternância para desfazer fatos auditados.

Não recebido abre o diálogo canônico: item explícito quando há vários, motivo por texto ou áudio, fotos/vídeos complementares, setor responsável, posto quando necessário e opção de retorno da etapa de preparo. O compositor de mídia conserva câmera, vídeo até 60 segundos, clipe, revisão e nomes de cliente/pedido. Salvar valida antes de upload/mutação; falha conserva rascunho e operação para reintento. O feedback é mantido pelo Control pai para não desaparecer quando o botão de recebimento é substituído pela próxima ação.

No servidor, checkReceipt e confirmReceipt persistem os fatos separados, vinculados à revisão atual e ao entregador. Recusa, correção e fato auditado são atômicos/idempotentes. O contexto interno de recusa verifica autenticação, posse, estado e revisão sem conceder ao entregador poderes de conferidor ou gerente. A autorização/correção reutiliza changeCorrection e applySectorReturn. Entregador registra a pendência; retorno físico exige gerência. Confirmação de gerente autoriza quando o retorno é elegível; os bloqueios existentes continuam prevalecendo.

Corrigido não recebe nem libera o pedido: é necessária nova conferência e encaminhamento. A nova revisão exige outra decisão do entregador. Histórico/timeline distinguem conferência, recebimento e recusa; a pendência mostra motivo, destino e evidências com acesso privado para o setor autorizado.

Campos checked, outcome, refused e correctionId em orderDispatchConfirmations são opcionais. Recebimentos históricos sem outcome conservam sua interpretação e não são reescritos. Não foram criadas tabelas/índices, nem migrados pedidos antigos. Escolha em Prontos e troca autorizada preservadas.

## Validação

- **396 testes aprovados, zero falhas**, consolidados por arquivo em validation-summary.json: despacho backend/UI, novo fluxo backend/UI, financeiro, notificações de entrega, alterações de pedido, conferência simplificada, mídia privada, retornos e timeline (11 arquivos). A recusa mantém a timeline em Não recebido · em correção, sem indicar recebimento ou saída como próxima ação.
- Cobertura nova: conferir sem receber/sem sair; recebimento idempotente; recusa idempotente sem duplicar correção; revisão/posse/unidade/posto inválidos; somente imagem rejeitada; áudio sem texto aceito; evidência privada permitida ao setor e negada a leitor sem atribuição; retorno pendente/autorizado; Corrigido → nova conferência/liberação → nova decisão; leitura de fato histórico sem reescrita; UI nos dois temas, destino/motivo obrigatórios e rascunho após erro.
- As suítes antigas de recebimento agora preparam o fato Conferido antes de testar Recebido. Expectativas de texto/timeline foram atualizadas para a separação aprovada; não foram removidas asserções de autorização, concorrência ou envio único.
- ESLint e Prettier dos arquivos de implementação/teste: aprovados.
- `npm run build`: aprovado, incluindo TypeScript. Avisos existentes de anotação de dependência/tamanho do bundle não impediram a compilação.
- `npm run guard:all`: aprovado (baseline, decisões, copy, escopo, protegidos, staging, fonte do catálogo e primitivos). Prova de escopo: nenhum arquivo fora dos permitidos mudou, staging vazio e branch/HEAD preservados.

## Ativação local e integridade

Backup SQLite consistente de 98.140.160 bytes, integrity_check=ok. Dry run e ativação concluídos com exit 0 exclusivamente em http://127.0.0.1:3210, codegen desativado, sem remoção de tabelas/índices ou migração de dados. Configuração privada, env e gerados permaneceram inalterados; arquivo temporário de credencial removido.

Auditoria após ativação: **14 operadores e 59 documentos de negócio idênticos ao backup**, integridade ok. Nenhum pedido real foi criado/alterado para QA. A sonda com identificadores deliberadamente inválidos confirma que checkReceipt, confirmReceipt e refuseReceipt estão registrados e rejeitam entrada inválida; não equivale a receber/recusar um pedido real. O ciclo completo foi exercitado em convex-test. Teste físico no celular permanece a realizar pelo usuário.

Evidências externas em `%LOCALAPPDATA%/AlvoradaERP/qa414`: before.json, cópias before/, tests-first.json, receipt-backend.json, regression.json, final-tests.json, timeline-final.json, validation-summary.json, build.log, lint.log, lint-final.log, format.log, backup-proof.json, dry-run-proof.json, activation-proof.json, data-proof.json, runtime-probe.json, guard.log e scope-proof.json. Backup/arquivos privados não são anexados à documentação.

Baseline anterior à implementação em `.codex/worktree-baseline.json`. Alterações anteriores preservadas; somente arquivos permitidos no contrato. Sem staging, commit ou push Git, comunicação externa, alteração de operadores/permissões ou pedidos reais.
