# DEC-CATALOGO-536 — Home e hierarquia dos menus operacionais

Status: approved_later. Fonte humana: pedido de 02/11/2026 para inserir Home nos cabeçalhos iniciais de cada módulo, regressar a Pedidos/Delivery, agrupar listas longas de pendências por fila e ordenar o menu como Geral, Nesta tela e Alertas de autorização. O usuário solicitou guias destacadas, chevrons/letras padronizados, aplicação em todos os elegíveis e checklist ao final. Transcrição verificável externa: `qa-navegacao-536/aprovacao.md`.

- Reutilizar o botão de retorno canônico, com ícone Home nos cabeçalhos iniciais. Manter Voltar nas telas internas, pesquisa, edição, pagamento e conferência. O início dos gerentes continua Pedidos/Delivery; outros perfis seguem seu início autorizado. Preservar callbacks de saída e bloqueios de operações em andamento.
- Os menus de três listras compartilham guias Geral, Nesta tela e Alertas de autorização, nessa ordem. O menu pessoal do perfil conserva suas funções. Não criar controles concorrentes no catálogo público.
- Guias com maior peso visual que as opções; chevrons equivalentes com o mesmo desenho, tamanho e peso, alvo mínimo existente de 44px, mesma tipografia para opções equivalentes. Reutilizar disclosure canônico para grupos, Zoom, Saúde, preferências e notificações.
- Pendências e avisos em grupos recolhíveis por fila factual: Urgente, A corrigir, Pendente e Informativo, com contagem. Preservar registro, autorização, seleção, comunicação persistente, responsabilidade e histórico. Abrir o grupo não executa, autoriza nem dá ciência à ocorrência.
- Preservar todos os destinos, funções, acesso, temas e escalas. Nenhuma alteração no backend, catálogo público ou regras comerciais. Fontes de navegação protegidas: `src/App.tsx` e `src/auth/operationalNavigation.ts`.

Fontes canônicas existentes: HeaderSurfaceBackButton, OperationalPageHeader, DashboardMenu, OperationalAppearanceMenu, OperationalAttention, DashboardModuleMenu, AppearanceControls, AuthorizationAlertSettings e DeliveryPushSettings. Continuidade da DEC535, preservada nas evidências antes da baseline. Sem staging, commit ou push.
