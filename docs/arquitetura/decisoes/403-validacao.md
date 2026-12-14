# DEC-CATALOGO-403 — Validação e ativação local

Data: 20/10/2026. Fonte e aprovação: DEC-CATALOGO-403-fonte.md. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa403 e activation403.

## Resultado

Motivo obrigatório aceita texto válido OU áudio validado, permitindo ambos. Os três consumidores compartilhados são retorno do pedido, retorno do preparo por item e registro de problema na conferência, cobrindo os módulos já elegíveis. Fotos e vídeos continuam complementares; remover o único áudio sem texto ou manter gravação ativa bloqueia a confirmação. A interface explica a alternativa em dia/noite, usando os controles existentes.

Servidor revalida tipo, armazenamento, autoria, pedido/unidade/finalidade, estado pronto e expiração. Vinculação é atômica e só ocorre após envio concluído. Não aceita reserva não enviada, arquivo apagado/expirado/cancelado, mídia de outro autor/pedido ou referência já consumida em novo comando. Idempotência de comando confirmado é preservada. A autorização gerencial de problema relatado por outro conferidor só reutiliza evidência já vinculada à correção exata. Texto original vazio é preservado; “Motivo em áudio” identifica o conteúdo nos sumários/impedimento/correções/histórico, impedindo liberação indevida por texto vazio.

Não houve mudança de esquema, permissões, designações, papel gerencial, confirmações ou ciclo Corrigido → nova conferência. Comunicação externa continua em espera. Selecionar arquivo de áudio funciona no HTTP local; gravação direta mantém a exigência de contexto seguro e o aviso/fallback existentes, sem ativação de HTTPS.

## Verificações

- Linha de base anterior à tarefa: 1.743 entradas; branch feature/m005-caixa e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4 preservados. Cópias e hashes antes da edição em qa403/before e before.json. Nenhum staging, commit ou push.
- 273 testes aprovados em 16 arquivos, consolidados por suíte completa em consolidated-tests.json: core-tests.json (201), regression-tests.json (53), final-extra-tests.json (39, substituindo integralmente os 20 casos anteriores de reasonMedia.test.ts por 22 atuais). Sem duplicação de testes no total.
- Casos novos cobrem áudio sem texto e ambos, texto/foto/vídeo sem motivo válido, máximo de texto, gravação ativa/remoção, envio falho/reintento, reserva inválida, arquivo de outro autor/finalidade, storage apagado, assinatura inválida de áudio, reaproveitamento indevido e idempotência. Retorno por pedido/item e presencial de mesa; problema relatado por operador diferente, autorização gerencial, Corrigido e nova conferência. Regressões de conferência/retornos, Produção, fila da jornada, transporte privado, player e gravador existentes passaram.
- Um caso inicial do teste novo de ciclo completo tentou preparar antes de Assumir e foi corretamente recusado. Corrigida somente a montagem do teste para executar Assumir; validações e bloqueios do produto preservados. core-tests e a execução posterior de toda a suíte de mídia passaram.
- TypeScript do produto via npm run build e TypeScript adicional dos testes passaram. ESLint dos 18 arquivos TS/TSX permitidos sem warnings; rechecado teste ampliado. Prettier dos arquivos permitidos. Build Vite aprovado; avisos preexistentes de anotação do Zod e tamanho do bundle permanecem sem alteração funcional.
- Prévia dos componentes reais com transporte isolado e áudio sintético, sem pedidos reais: motivo-audio-dia.png (360×800), motivo-audio-noite-320.png (320×740, escala 1,08) e correcao-audio.png. Campo escrito vazio e CTA habilitado apenas com áudio; player e Corrigido acessíveis no setor. Painéis com largura de conteúdo igual à largura disponível (342/302 px), sem estouro horizontal; rolagem interna e rodapé de confirmação preservados. visual-proof.json contém as medidas. Aba e servidor temporários encerrados; viewport restaurado.
- npm run guard:all é a checagem final obrigatória; resultado registrado em qa403/guard.log. scope-proof.json compara os hashes com a captura anterior ao contrato, incluindo arquivos protegidos, HEAD, branch e staging.

## Ativação

Backup SQLite consistente com integrity_check=ok e 96.620.544 bytes antes de ativar. Dry run e deploy somente em http://127.0.0.1:3210, ambos exit=0, sem codegen ou alteração do esquema. Configuração privada e arquivos gerados conservaram os hashes. Arquivo temporário de credencial removido e logs redigidos.

Comparação após ativar: 14 operadores e 51 documentos de negócio idênticos ao backup, integridade SQLite ok (activation403/data-proof.json). Preview http://padaria.local:5173 responde 200; mídia sem autenticação retorna 403; origem local autorizada responde 204 e origem externa retorna 403 (qa403/local-serving-proof.json). Nenhum pedido real alterado para QA, serviço externo, transcrição, push, túnel, hospedagem ou comunicação externa ativados.
