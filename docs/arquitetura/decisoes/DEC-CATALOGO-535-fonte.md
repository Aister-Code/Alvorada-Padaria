# DEC-CATALOGO-535 — Início do gerente com módulos e navegação organizada

Status: approved_later. Fonte humana: pedido de reorganização da tela inicial do gerente, Ruth e autorizados, e aprovação “perfeito, implemente com todas as funcoes de cada elemento que permanecer”. Transcrição e proposta verificáveis em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-gerente-535/aprovacao.md` e `proposta-aprovada.html`.

- Rodapé: Pedidos, PDV, Caixa e Agenda, preservando permissões e funções existentes.
- Gestão, Clientes e Estoque no menu de três listras, separados por linhas e com seus submenus funcionais. Preservar usuários/acessos, configuração do cardápio, pendências, central/histórico, cadastro de clientes e lista de preços.
- Faixa horizontal canônica do cardápio, somente texto, na ordem Delivery, Mesas, Balcão, Encomendas e Mensagens. O módulo selecionado apresenta suas filas diretamente.
- À direita de cada fila: ícone de pedido e quantidade, divisória e ícone de mensagem verde e quantidade de conversas pendentes autorizadas. Manter destinos, escopo e acesso nativos. Sem inventar zero enquanto indisponível ou carregando.
- Retirar o título de conteúdo Pedidos, controles Lista/Grade, chevrons de expansão dos módulos e antigo menu Opções de Pedidos. Manter mapa de mesas e demais funções dos elementos que permanecem.
- Preservar identidade, perfil, aparência, ajuda, catálogo, urgências/correções, permissões, dia/noite e escalas. Sem mudanças no catálogo público, backend, dados, finanças ou regras das filas.

Fontes funcionais existentes: `src/pages/dashboard/page.tsx`, `ManagerSummary.tsx`, `MainOperationalOverview.tsx`, `DashboardMenu.tsx`, `src/pages/encomendas/EncomendaSummary.tsx`, `OperationalStageConversations.tsx` e `useManualOrderContacts.ts`. Fontes visuais canônicas: `CategoryTab` e `useCatalogCategoryRail`, protegidas contra edição. Continuidade DEC522, DEC523 e DEC534, sem alterar seus demais escopos. Contrato e baseline anteriores arquivados antes da implementação. Sem staging, commit ou push.
