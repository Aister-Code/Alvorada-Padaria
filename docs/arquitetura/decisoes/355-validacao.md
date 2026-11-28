# DEC-CATALOGO-355 — Correção da orientação inicial do chat

Decisões usadas: DEC-CATALOGO-355 (aprovação explícita e copy) e DEC-CATALOGO-338 (painel nativo canônico e acessos). Demais autorizações, decisões e alterações anteriores preservadas na linha de base. Evidência e limite: `DEC-CATALOGO-355-fonte.md`.

## Resultado

- Colaborador: “Envie uma mensagem para conversar com o cliente.”
- Cliente: “Envie uma mensagem para falar com o atendimento.”

O mesmo ChatPanel atende pedidos/setores (OperationalOrderContact), lista nativa, alertas (NativeChatAlerts), Ajuda (CustomerChatEntry) e Meus pedidos (CustomerOrdersSheet), através de NativeChatProvider. Usa somente o scope.audience já existente; aplica-se igualmente nos temas dia/noite. A condição de conversa ainda não iniciada permanece a mesma.

Comparação integral contra o arquivo anterior comprovou que apenas a copy ganhou a escolha por interlocutor. Nenhum estilo, componente, comportamento, acesso, áudio, mídia, histórico, notificação, dado ou backend mudou. Módulo servido no preview com HTTP 200. Evidência: qa355/copy-proof.json.

## Verificações

- Suítes existentes: ChatPanel, NativeChatProvider, CustomerChatEntry, NativeChatAlerts e Inbox. Não foram acrescentados testes para esta correção reversível de copy.
- ESLint e Prettier do único arquivo funcional.
- `npm run guard:all`: contrato/decisões, baseline, escopo, arquivos protegidos, staging, copy, catálogo e controles canônicos.
- Auditoria independente contra o estado anterior, incluindo alterações antigas: qa355/source-audit.json.

Relatórios e resultados efetivos de cada comando ficam em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa355` (tests.json, tests-status.json, lint-status.json, format-status.json e guard-status.json). Nenhum staging, commit, push ou deploy de backend.

A verificação desta tarefa usa fonte, testes DOM existentes e transformação do módulo no preview; não foi feita inspeção visual no aparelho físico.
