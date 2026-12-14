# DEC-CATALOGO-414 — Conferência, recebimento e recusa do entregador

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e implemente Conferido → Recebido / Não recebido, com motivo, mídias e setor responsável na recusa, salvando a pendência com retorno autorizado, Corrigido e nova conferência, dia e noite.”

A proposta aprovada distingue conferir itens de receber o pedido. Após Conferido, oferecer Recebido ou Não recebido. A recusa abre motivo, mídias e setor responsável; salvar registra a pendência, e o retorno de etapa segue autorização existente. Pendente não equivale a recusado e desligar um controle não desfaz fatos auditados.

## Aplicação autorizada e fontes locais

Esta decisão substitui apenas a confirmação combinada Conferido e recebido pela nova sequência. A escolha em Prontos e a alteração autorizada de DEC413 permanecem vigentes.

- DispatchPanel/DispatchControl e um controle canônico de recebimento compartilhado apresentam a sequência nos mesmos consumidores, grade/lista e dia/noite. Reutilizar DeliveryActionButton, OperationalDialog, OperationalReasonField, ReasonMediaComposer e ReturnDestinationChoices. Item com problema é explícito quando houver vários; setor responsável e posto quando necessário, conforme os controles existentes. Texto ou áudio obrigatório; foto/vídeo complementares e captura de DEC411 preservados. Salvar somente após validação, preservar rascunho em erro e confirmar sucesso.
- dispatch.ts/handoff vincula os fatos à revisão atual do pedido, conferência e entregador. Persistir Conferido separado de Recebido em orderDispatchConfirmations, com campos opcionais compatíveis com registros históricos (registros antigos continuam recebidos). Exigir Conferido no novo recebimento, não permitir saída sem Recebido e invalidar os fatos atuais quando mudar revisão/conferência/entregador. Não oferecer desfazer por alternância.
- Recusa autenticada, somente no pedido atribuído e antes da saída, registra fato auditado e pendência atomicamente. Reutilizar conferenceCorrections/changeCorrection com contexto interno estrito de recusa, sem conceder ao entregador poderes de conferidor ou gerente. Motivo e mídias privadas ficam vinculados à correção para o setor autorizado; negar outras unidades, outros pedidos, outros entregadores e leitores sem autorização.
- Reutilizar autorização de retorno, Corrigido e nova conferência de DEC395/397. Retornar etapa de preparo exige gerência; quando o gerente salva e o retorno é elegível, sua confirmação pode registrar a autorização existente. Bloqueios financeiros/saída/serviço/cancelamento permanecem. Sem retorno permitido, conservar a pendência e o bloqueio, sem retornar silenciosamente. Encaminhar ao setor não equivale a concluir preparo, corrigir, reconferir ou receber.
- Após Corrigido e nova conferência/liberação, exigir nova conferência e decisão do entregador. Manter escolha em Prontos e troca autorizada de DEC413, sem nova primeira escolha na Entrega. Histórico e timeline distinguem Conferido, Recebido e Não recebido.

Fontes verificáveis: dispatch.ts (handoff, confirmReceipt e depart); schema.ts/orderDispatchConfirmations; conferenceCorrections.ts (changeCorrection, autorização/correção e opções por item); returns.ts/applySectorReturn; fulfillment.ts (bloqueio e verificação de Correções); reasonMedia.ts (vínculo e acesso privado); DEC-CATALOGO-413-fonte.md, DEC-CATALOGO-395-fonte.md, DEC-CATALOGO-397-fonte.md e DEC-CATALOGO-411-fonte.md.

## Verificação e ativação

Capturar baseline/cópias antes de produto. Testar sequência, autorização/posse/unidade, revisão/conflitos/repetição, apenas foto/vídeo, áudio, mídias privadas no setor, retorno pendente/autorizado, Corrigido, nova conferência/liberação e nova decisão, além de regressões de entrega e financeiro. Executar lint, formatação, build e npm run guard:all. Ativação somente no backend local existente após backup consistente, dry run e comparação de documentos/operadores; codegen desativado e campos opcionais, sem migração de fatos históricos. Não modificar pedidos reais para testar, permissões, credenciais existentes ou configuração privada. Sem staging, commit, push ou comunicação externa. Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa414 e registro em 414-validacao.md.
