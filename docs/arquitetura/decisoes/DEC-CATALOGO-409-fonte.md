# DEC-CATALOGO-409 — Salvamento do problema e controles tonais

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário confirmou: “Sim, fechar o formulário e voltar ao cartão, mantendo a etapa atual com o problema registrado. Aprovado: registre a nova decisão, corrija o salvamento e padronize os botões com musgo no dia e cinza à noite.”

Evidência visual: captura local C:/Users/aiste/AppData/Local/Temp/codex-clipboard-cbc9b10f-198e-4abd-b5be-3f9000177c00.jpg e relato anterior de ausência de confirmação/conclusão ao salvar. Aprovação da proposta de controles musgo #E8EDDF com ícone oliva no dia, cinza #363B3A e ícone #D7DEDB à noite, toque mínimo 44px e sem bordas decorativas.

## Escopo aprovado

Após resposta bem-sucedida do salvamento de problema/solução, mostrar confirmação canônica, fechar formulário e recolher detalhes do cartão em grade; em lista recolher a seção do entregador. Não avançar estado operacional, nem confirmar recebimento/entrega. Durante envio sinalizar salvamento; em falha manter formulário, texto, anexos e tentativa idempotente para nova tentativa. Preservar validações de DEC408 e mídia privada de DEC406.

Usar variante contextual compartilhada nos controles equivalentes: voltar/fechar/editar existentes via token, expandir/recolher cartão/seções e retornar etapa/preparo. Preservar ações destrutivas e CTA principal. Manter identidade oliva do cabeçalho e paleta grafite aprovada; alterar apenas controles contextuais para cinza neutro à noite.

## Fontes de implementação

DispatchPanel.tsx: Control.act salva via HTTP e só fecha editing, sem callback para recolher cartão/seção. OrderSummaryCard.tsx: contexto retém detalhes mas não oferece retorno ao resumo. InlineOrderSection.tsx e botões de retorno em OrderActionsMenu/ItemPreparationReturn: ícones sem fundo tonal. buttonVariants.ts e index.css são fontes canônicas dos tons. Não alterar backend, pedidos reais, permissões, esquema, staging, commit ou push.

## Verificação

Testar confirmação e fechamento somente após sucesso, estado do comando preservado, falha conserva edição, regressões de motivo e mídia, controles equivalentes e dia/noite; build, lint, formatação e npm run guard:all. Baseline anterior em %LOCALAPPDATA%/AlvoradaERP/qa409/before.json.
