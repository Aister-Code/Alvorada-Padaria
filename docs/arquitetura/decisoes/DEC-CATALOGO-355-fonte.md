# DEC-CATALOGO-355 — Mensagem inicial do chat por interlocutor

Status: approved_later. Autorização explícita do usuário nesta conversa: “aprovado, implemente essa correção em todos os acessos do chat, no modo dia e noite, mantendo o restante como está.”

## Copy aprovada

1. No ERP do atendente: “Envie uma mensagem para conversar com o cliente.”
2. No cardápio do cliente: “Envie uma mensagem para falar com o atendimento.”

Evidência visual fornecida: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-609f68ed-f942-4edb-9885-d14969eae966.jpg. A captura mostra o interlocutor Aister na tela interna Conversa com a orientação indevida para falar com o atendimento.

## Fonte e implementação limitada

- src/pages/chat/ChatPanel.tsx: bloco !data.threadId da Conversation contém o texto compartilhado; scope.audience já distingue customer/operator no nome do interlocutor, nas ações e nas mensagens. Reusar esse discriminante somente para escolher a copy aprovada.
- src/pages/chat/NativeChatProvider.tsx centraliza a abertura de ChatPanel. Chamadas reais: OperationalOrderContact (pedidos/etapas/setores), NativeChatAlerts (avisos de ambos os públicos), CustomerChatEntry (Ajuda), CustomerOrdersSheet (Meus pedidos) e a lista NativeInbox de src/pages/whatsapp/page.tsx.
- DEC-CATALOGO-338 e sua fonte preservam identidade, texto/áudio/mídia, alertas, acesso por contexto/pedido e permissões.

Não mudar componentes, estilos, tema, tamanho, layout, condições de apresentação, ações, mensagens existentes, notificações, backend, permissões, usuários ou dados. A mesma condição vale para todos os acessos e para dia/noite. Demais decisões e alterações anteriores permanecem preservadas na linha de base.

## Verificação

Revisão do diff contra a fonte anterior, suíte existente do painel e acessos nativos, ESLint/Prettier do único arquivo funcional e npm run guard:all. Sem novos testes para esta correção reversível de copy, sem publicação/backend/staging/commit/push.
