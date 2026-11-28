# DEC-CATALOGO-410 — Salvar visível e nome do entregador no cabeçalho

Status: approved_later. Data: 20/10/2026.

## Fonte humana

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e implemente: Salvar visível ao escrever, botão apenas Salvar e nome do entregador na mesma linha, passando inteiro para a segunda quando não couber, nos componentes equivalentes, dia e noite.”

A proposta imediatamente anterior aprovada determina subir o formulário ao focar o campo, considerando o teclado; manter Salvar logo acima do teclado sem encobrir texto/mídias; usar somente Salvar para problema e solução; apresentar Entregador e nome na mesma linha quando couber e transferir o nome completo para a linha seguinte quando faltar espaço. Nomes maiores que toda a linha podem ocupar mais linhas para não cortar ou transbordar.

## Implementação autorizada

Corrigir o hook compartilhado useIssueFieldScroll, hoje baseado em form.querySelector(button), que pode selecionar Fechar em vez de Salvar. Referenciar explicitamente a ação, considerar visualViewport (resize/pan), janela/rolagem, foco e altura real do botão; reservar espaço no fluxo e posicionar a ação acima do teclado quando necessário. Preservar foco, texto, rascunhos, acessibilidade, validações e comportamento de salvar de DEC409/408. Aplicar aos dois intentos do mesmo formulário canônico do entregador em grade/lista, dia/noite. Não alterar os diálogos de retorno/conferência que têm escopos e ações diferentes.

InlineOrderSection fornece composição canônica para resumo que flui como uma unidade junto ao título. CourierOrderSection conserva nome no cabeçalho tanto aberto como fechado e não o duplica no corpo. Usar o slot canônico actions para manter edição no cabeçalho, sem antecipar consultas privadas. Preservar hierarquia e tokens aprovados; nenhuma nova borda decorativa.

## Fontes verificáveis e validações

Fontes locais: DispatchPanel.tsx (Control, edição de problema/solução e CourierOrderSection); useIssueFieldScroll.ts e teste atual; InlineOrderSection.tsx e seu slot actions. DEC409 rege fechamento após confirmação sem avanço de etapa; DEC408 rege alerta de motivo e temas.

Validar teclado com VisualViewport, fallback de janela, alvo Salvar apesar de Fechar/mídias anteriores, foco, pan, limpeza ao fechar, anexos extensos e nome completo no cabeçalho; revisão visual de quebra real em largura estreita e dia/noite; regressões de salvamento/validação, tipos/build, lint, formatação e npm run guard:all. Evidências e baseline prévio em %LOCALAPPDATA%/AlvoradaERP/qa410. Nenhuma alteração em backend, pedidos reais, permissões, transporte ou nomes de mídia; sem staging, commit ou push.
