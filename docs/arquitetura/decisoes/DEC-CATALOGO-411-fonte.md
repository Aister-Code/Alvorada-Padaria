# DEC-CATALOGO-411 — Captura de foto e vídeo e clipe de mídias

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e implemente foto pela câmera, vídeo com contador e parada automática aos 60 segundos e clipe para mídias existentes, no problema e na solução, dia e noite, preservando as validações.” A proposta aprovada prevê câmera, foto com revisão/refazer, vídeo com contador e parada automática, clipe para mídias já existentes, mantendo texto ou áudio como motivo.

Diagnóstico verificável: ReasonMedia.tsx usa um input de arquivo e pick(kind) nos ícones de câmera/vídeo; não captura imagem nem grava vídeo. useAudioRecorder é o gravador existente somente de áudio, com 120s. ReasonMediaComposer já é o componente canônico usado por problema/solução e outros motivos elegíveis de DEC402/405.

## Implementação autorizada

Atualizar o compositor canônico, mantendo uma só implementação nos seus consumidores: câmera abre captura de foto com preferência por câmera traseira, prévia, tirar, revisar/refazer e usar; vídeo abre prévia, grava por ação explícita, mostra contador 0–60s, permite concluir antes e para automaticamente aos 60000ms. Revisar/refazer/usar o vídeo antes de anexar. Clipe seleciona foto, áudio ou vídeo existente, sem captura forçada. Microfone e limite de 120s atuais permanecem.

Reutilizar OperationalDialog, botões/fechamento e ChatMedia canônicos em dia/noite. Permissões de câmera/microfone somente no clique humano; HTTPS obrigatório. Erros de permissão, indisponibilidade, formato/tamanho, captura vazia ou falha devem ficar visíveis com alternativa de clipe. Cancelar, fechar, trocar captura ou desmontar libera tracks/timers e invalida respostas tardias, sem anexar conteúdo indevido. Ao ocultar a página, interromper vídeo para revisão e liberar a câmera. Durante captura/permissão/finalização/revisão bloquear o salvamento e gravações concorrentes.

Arquivo só entra em rascunho ao Usar foto/vídeo e passa por reasonFileKind e limite de cinco anexos. Manter 10MB para foto/áudio, 25MB para vídeo, MIME existentes, nomes de cliente/pedido/finalidade de DEC406, upload privado somente ao Salvar e motivo por texto/áudio de DEC408. O limite de 60s rege a nova gravação; não alterar regras atuais dos arquivos existentes ou validações do servidor. Não transcrever, enviar automaticamente, mudar etapa, autoria, acesso ou dados reais. Sem backend/schema/deploy, staging, commit ou push.

## Referências técnicas e verificação

Fontes locais: ReasonMedia.tsx; useReasonMedia; reasonMediaApi.reasonFileKind; chat/nativeContracts e chat/api; OperationalDialog; useAudioRecorder e testes. Referências primárias: https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/start e https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/MediaRecorder e https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia . MediaRecorder usa dados finais no evento stop; timeslice não é relógio, portanto usar temporizador próprio para os 60s.

Testar streams/MediaRecorder simulados, foto por canvas, contador e parada, revisão/refazer/cancelamento, respostas tardias, limite/tipo/tamanho, erros, bloqueios, clipe e upload/nome/validação preexistentes. Regressões do entregador, UI em ambos temas, build/tipos, lint, formatação e npm run guard:all. Sem ativar câmera/microfone físico do usuário em QA; registrar essa limitação. Baseline e evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa411.

## Correção de compatibilidade do salvamento — 20/10/2026

Após a implementação, nesta conversa o usuário reportou: “qndo clica em salvar aparece a mensagem de que nao foi possivel salvar, tenten novamente.” Esta correção cumpre a aprovação original de preservar as validações e enviar a mídia no Salvar. Diagnóstico local verificável: useReasonCamera e ReasonMediaComposer mantêm durationMs no rascunho de vídeo; reasonMediaApi.uploadReasonMedia inclui durationMs indiscriminadamente; convex/chat/nativeMedia.ts:validateChatMedia rejeita durationMs para qualquer kind diferente de audio; reasonMedia.commitUpload chama esse validador. Portanto vídeo gravado com duração é recusado mesmo com conteúdo/tamanho válidos.

Corrigir somente a serialização do transporte compartilhado: durationMs é enviado para áudio quando presente; foto e vídeo omitem esse metadado não aceito. Conservar a duração no rascunho para prévia/contador e manter o limite de gravação. Não afrouxar validador, mudar backend, esquema, acessos, vínculo atômico, estado de pedido ou layout. Testar o corpo binário real do upload contra validateChatMedia real, com foto/vídeo/áudio, e comprovar que vídeo de 60s com duração no rascunho é aceito pelo contrato atual sem enviar durationMs. Evidências de reprodução e auditoria em %LOCALAPPDATA%/AlvoradaERP/qa411-save.

A sugestão nova do usuário sobre ordem de leitura por setor permanece proposta para confirmação de decisão própria; esta correção não altera a ordem dos cartões.

O usuário esclareceu na resposta assíncrona desta conversa: “com foto e texto gravados”. Leitura autorizada dos logs do backend local (sem imprimir credenciais ou dados pessoais) identificou cinco falhas POST /operations/reason-media com Uncaught TypeError: Can't re-read streaming Blob, inclusive nas tentativas recentes. Evidência sanitizada em qa411-save/backend-errors.json. privateHttp.ts lê partes do mesmo Blob de request várias vezes (prefixo, metadados e conteúdo), e depois relê file para assinatura, hash e armazenamento. A implementação do runtime local é de leitura única, diferentemente do Blob em memória dos testes.

Correção necessária dentro do transporte aprovado DEC405: materializar o corpo binário uma vez após conferir limite de tamanho, decodificar prefixo/metadados a partir do mesmo ArrayBuffer e usar bytes materializados para assinatura, hash e armazenamento. Materializar arquivo multipart uma única vez também. Conservar todas as validações de tamanho, MIME, assinatura, origem, acesso, expiração e idempotência. Teste HTTP com Blob artificial de leitura única deve falhar antes e passar depois. Ativação somente local conforme DEC405, com backup SQLite consistente, dry run, codegen desativado e auditoria de dados/configuração/gerados; nenhuma migração ou novo campo. Não registrar problema em pedido real durante QA.
