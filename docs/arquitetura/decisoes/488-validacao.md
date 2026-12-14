# DEC-CATALOGO-488 — validação

Decisões usadas: DEC-CATALOGO-488 e DEC-CATALOGO-483.

OrderActionsMenu agora reutiliza MessageSquareWarning nas duas linhas Pedir correção: Ações do pedido e Correções e trocas. Ícone de 20 × 20px, traço 2, shrink-0 e aria-hidden=true, mantendo gap de 12px, cor herdada e nome acessível. Segue as dimensões de Pagamento, Editar pedido e Cancelar pedido; Imprimir pedido conserva seu ícone anterior de 16px. Nenhum handler, condição de elegibilidade, consulta, mutação, texto ou controle foi alterado.

Todos os consumidores do componente compartilham a correção quando a ação já está disponível: Balcão/PDV, Mesas, Atendimento/Cardápio, Encomendas, Produção e Conferência. As condições que omitem a ação em Delivery e Caixa permanecem. Não houve ampliação de permissões.

Prévia 488 com componentes reais e transporte/funções em memória da prévia 484, sem escrita em pedidos reais. Menu mobile dia (360 × 760) em mobile-dia.png; menu desktop noite (1280 × 720, leitura ampliada) em desktop-noite.png. menu-geometry.json registra dimensões, gap, traço e acessibilidade das linhas. Evidências externas: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-icone-correcao-488.

96 testes existentes aprovados: OrderActionsMenu (89) e OrderItemExchange (7), abrangendo menus, correções, trocas, autorizações e temas. Sem criar testes que apenas espelhem a adição do ícone nem aumentar timeouts. TypeScript completo, ESLint, Prettier e npm run guard:all aprovados, conforme checks.json e guard-all.log. O guard confirmou decisões/fontes, escopo, linha de base, protegidos preservados, staging vazio e primitivos canônicos.

Linha de base suja e cópias anteriores preservadas em pre-task.json, baseline.json e before/. Sem backend, schema, ambiente, dados reais, staging, commit ou push. O mesmo endereço móvel https://padaria.local:5173/ entrega o código atualizado; mobile-health.json registra a conferência da versão 488. Não houve teste físico no celular.
