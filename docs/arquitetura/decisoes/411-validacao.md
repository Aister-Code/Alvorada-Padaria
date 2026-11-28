# Validação — DEC-CATALOGO-411

Data: 20/10/2026. Decisões utilizadas: DEC-CATALOGO-411, DEC-CATALOGO-405, DEC-CATALOGO-406 e DEC-CATALOGO-408.

## Resultado

O compositor canônico agora abre câmera para foto e vídeo, com preferência pela câmera traseira. Foto usa JPEG com revisão, Refazer e Usar foto. Vídeo começa por ação explícita, mostra contador, permite concluir antes e para automaticamente aos 60000ms, indo para revisão com Refazer e Usar vídeo. Clipe escolhe imagem, áudio ou vídeo existente sem forçar captura; microfone preserva a gravação de áudio anterior.

Nada é anexado antes de Usar e nada é enviado antes do Salvar existente. Captura/permissão/revisão bloqueiam salvamento e gravações concorrentes. Permissão negada, HTTPS indisponível, formato não suportado, arquivo vazio, tamanho excessivo e falha de gravação apresentam erro e alternativa do clipe. Cancelar, fechar, desmontar e respostas tardias liberam/inutilizam recursos; ocultar a página conclui a gravação ou cancela a prévia. Mantidos limites de cinco anexos, 10MB foto/áudio e 25MB vídeo, texto ou áudio como motivo, nomes de cliente/pedido/finalidade e transporte privado existente. O limite de 60s aplica-se à nova gravação; não muda validações dos arquivos preexistentes nem do servidor.

## Testes e revisão

- 148 testes passaram em 7 suítes: captura/ciclo de vida, compositor/revisão, mídia e validação anteriores, entregador, nomes, gravador de áudio e mídia do servidor. Relatório regression.json, success=true.
- Cobertura nova inclui foto por canvas, contador 59–60 e parada única, conclusão antecipada, refazer, cancelamento/fechamento, autorização tardia, codificação tardia, negativa de permissão, HTTPS, suporte de formato, vídeo vazio/maior que 25MB, falha de gravador, página oculta, clipe sem captura forçada, limite de cinco, problema/solução dia/noite, nomes contextuais e ausência de upload antes de Salvar.
- Revisão no navegador com stream de canvas e MediaRecorder real, sem câmera/microfone físicos: foto foi capturada/revisada e anexada só ao Usar foto; vídeo sintético gravou por 60 segundos de relógio, parou sem clique e foi à revisão 01:00 / 01:00. Tema claro na foto e grafite no vídeo. Capturas photo-review.png, video-recording-night.png e video-review-night.png em %LOCALAPPDATA%/AlvoradaERP/qa411. Prévia isolada não grava pedidos nem faz upload. Hardware/permissão do celular não foram testados fisicamente.
- npm run build passou após corrigir somente a tipagem de uma opção de consulta do teste; build-final.log contém tipos e produção. ESLint e Prettier passaram.
- npm run guard:all executado no fechamento; comparar before.json e scope-proof.json para o escopo integral. Contrato/baseline de fase inicial preservados antes de incluir dispatch.test.tsx na lista permitida para atualizar os rótulos esperados da barra canônica; a auditoria final compara com o estado anterior a qualquer alteração da tarefa.

Sem backend/schema/deploy, alteração de pedidos reais, captura física, uploads reais ou mudança de autorização. Sem staging/commit/push; branch e HEAD preservados. Evidências: %LOCALAPPDATA%/AlvoradaERP/qa411 (before.json, contract-phase1.yaml, baseline-phase1.json, tests-initial.json, tests-ui.json, regression.json, build-final.log, lint.log, lint-final.log, format.log, guards.log e capturas).
