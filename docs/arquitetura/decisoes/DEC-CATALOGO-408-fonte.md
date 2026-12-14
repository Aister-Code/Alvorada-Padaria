# DEC-CATALOGO-408 — Alerta ao salvar mídia sem motivo e noite grafite/oliva

Status: approved_later. Data: 20/10/2026.

## Fonte humana

Nesta conversa, o usuário aprovou: “Aprovado, registre a nova decisão e implemente o alerta ao salvar apenas foto ou vídeo, sem orientação permanente, e o modo noite em grafite com oliva, eliminando o marrom e preservando as validações.”

A proposta aprovada especifica: Problema ao registrar; Solução ao resolver; retirar a orientação fixa; permitir a tentativa com foto/vídeo e mostrar junto ao campo “Descreva o problema por texto ou grave um áudio.” ou “Descreva a solução por texto ou grave um áudio.”; não enviar nem perder anexos; remover o alerta quando válido. Preservar a validação no servidor e os bloqueios de gravação/envio.

Paleta aprovada na mensagem anterior: fundo #151817, cartões #1E2320, seção expandida/mídias #272E29, texto #EEF2ED, secundário #ADB7AF, oliva #B8C9A4 com moderação. Cabeçalho oliva preserva identidade e coral permanece nas ações principais. As capturas e a hierarquia canônica de DEC407 são referência de layout; DEC406 rege mídias, nomes e transporte privado.

## Implementação delimitada

- OperationalReasonField deixa de exibir orientação permanente e oferece erro contextual com role alert, aria-invalid e vínculo aria-describedby. Manter rótulos, campo canônico, fechamento, limites e área de toque. A propriedade audioReason continua aceita para compatibilidade de consumidores, sem orientação fixa.
- DispatchPanel é a fonte das duas ações autorizadas. Com rascunhos de foto/vídeo, habilitar a tentativa de salvar; vazio continua desabilitado, gravação/envio continuam bloqueados. Se validReason rejeitar o motivo, mostrar o alerta contextual e revelar/focar o campo, antes de reserva/upload/comando. Conservar anexos e texto. O alerta deriva do estado atual após a tentativa, desaparece com texto/áudio válido e é limpo ao abrir/fechar/salvar. Não alterar finalidade, autoria, idempotência, permissões ou validação hasOperationalReason (mínimo de três caracteres ou áudio válido e limite de 500 caracteres).
- Paleta noturna central em index.css, com tokens compartilhados para superfícies expandidas e controles. Atualizar os overrides marrons identificados localmente em seções/cartões de pedido, campo de motivo, edição de pagamento/alterações, linha do tempo, cartões do gerente, compartilhamento, PizzaBuilder e ProductSheet. Fundos #32271f, #35251e, #352a1c, #34231c, #3b3022, #241b16, #3a342c, #321a12, #4a4036, #251c17, #271a15 e #2b211a passam a superfícies grafite ou controle/desabilitado do tema. Conservar texto/ícone/borda semânticos de erro/aviso e estados de seleção. Não mudar medidas, markup de seleção ou conteúdo do catálogo por causa da paleta.
- Componentes canônicos de títulos/escolhas, contexto de cartão e diálogo operacional passam a texto/superfície neutros do tema. Botão primário comum desabilitado usa superfície grafite e texto secundário em vez de coral semitransparente sobre fundo escuro, que produzia marrom; o bloqueio permanece. O dia mantém suas cores. Não usar seletor CSS global para mascarar classes antigas nem criar variante local para cada fluxo.
- Sem backend/schema, deploy, alteração de pedidos reais, credenciais, permissões, autorização gerencial, Corrigido, nova conferência, mídia privada, nomes ou comunicação externa. Sem staging/commit/push.

## Evidência e validação

Fontes de código: DispatchPanel.act e botão de salvar; useReasonMedia.validReason e hasOperationalReason em reasonMediaContracts.ts; OperationalReasonField; tokens .dark em index.css e ocorrências dark:bg marrons nos arquivos allowed_files. Servidor de reasonMedia/dispatch permanece protegido. Contrato próprio e baseline antes de implementação; evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa408.

Testar problema e solução, dia/noite, foto/vídeo isolados, nenhuma reserva/upload/comando na tentativa inválida, conservação de rascunhos, correção por texto/áudio e limpeza/fechamento; regressões do transporte e validações do servidor em memória. Revisar visualmente grafite, oliva e alertas em região estreita, sem microfone físico ou pedidos reais. Build/tipos, lint, formatação e npm run guard:all.
