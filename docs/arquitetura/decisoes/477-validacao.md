# DEC-CATALOGO-477 — controles leves do Balcão

Decisões utilizadas: DEC-CATALOGO-477, DEC-CATALOGO-476, DEC-CATALOGO-475. Fonte humana, proposta e aprovação em [DEC-CATALOGO-477-fonte.md](DEC-CATALOGO-477-fonte.md). A aprovação nova substitui o contorno do expansor da DEC476 somente nas fichas limpas do Balcão.

## Implementação

O chevron dessas fichas usa o Button canônico ghost com superfície transparente e borda zero, tanto ao expandir quanto ao recolher. O botão real permanece 44 × 44px, com ícone, rótulos, aria-expanded/controls, estado de operação em andamento e foco por teclado preservados. As outras filas e a retomada de rascunhos conservam seus controles.

O registro compartilhado buttonVariants oferece contextualInset: superfície contextual de 36 × 36px centrada, inset de 4px e pointer-events:none sobre o alvo de 44 × 44px. O menu integrado do Balcão usa essa variante em seu mesmo Button, com o mesmo ícone de 20px, orientação vertical, foco, pendências, permissões e ações. Não existe botão aninhado, hitbox menor ou markup local duplicado. Menus de edição e os demais consumidores mantêm as variantes anteriores.

Fontes, espaços, valor, identificação, altura e dados da DEC476 permanecem. Nenhuma mudança em backend, pagamento, conferência, retirada ou histórico.

## Validações

190 testes aprovados em quatro suítes existentes: OrderActionsMenu (86), presencial/page (42), OrderSummaryCard (59) e OperationalActionsMenu (3). TypeScript e ESLint aprovados. Não foram acrescentados testes que apenas espelhem classes de estilo.

Verificação visual e de interação com componentes reais e dados isolados do Convex em memória: dia e noite com escala ampliada, largura 319px sem transbordamento e cartões de 176px. Em ambos os temas, alvo do menu e do chevron 44 × 44px, superfície do menu 36 × 36px e chevron sem fundo e sem borda. As cores contextuais seguem os tokens existentes. O clique na margem direita do menu, fora dos 36px visíveis, abriu o menu único. O clique na borda esquerda da área invisível do chevron expandiu a ficha; a tecla Enter a recolheu. A data completa voltou ao expandir e o horário curto ao recolher. Nenhuma ação comercial foi executada.

Capturas 01–05 e medidas em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-controles-clean-477. Prévia isolada: https://padaria.local:5202/.codex/qa/477-mobile.html; tema noturno e leitura ampliada com ?theme=night&scale=large. A aba antiga estava em uma página de erro de conexão; uma nova aba válida foi usada para a conferência e para o resultado final.

## Atalho e fechamento

https://padaria.local:5173/ e os módulos atualizados responderam HTTP 200 com no-cache. O destino do atalho foi preservado; fechar e reabrir o aplicativo no celular carrega a versão atual. Não houve mudança de manifesto, service worker, segurança ou dados reais, nem controle remoto do celular.

Guard obrigatório: npm run guard:all, com saída em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-controles-clean-477/guard-all.log. Auditoria consolidada em [477-auditoria.json](477-auditoria.json). Linha de base capturada antes das alterações funcionais. Sem staging, commit ou push.
