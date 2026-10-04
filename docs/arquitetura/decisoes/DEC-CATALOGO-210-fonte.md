# DEC-CATALOGO-210 — Vitrine por dia e noite, configurável pelo gerente

Status: aprovado na conversa local de 2026-10-03.

## Fonte e autorização

O usuário relatou maior saída dos X à noite e de Bauru e Misto pela manhã e tarde. A proposta aceita foi manter as abas fixas, variar os Destaques e a ordem dos lanches tradicionais conforme o período, manter os artesanais e pizzas com os destaques cadastrados primeiro, sem ocultar produtos pelo horário, e disponibilizar dois períodos configuráveis pelo gerente.

Aprovação: "excelente entao, pode implementar".

Pergunta: "Para iniciar a troca automática, qual horário deve marcar o período da noite? O gerente poderá ajustar depois."

Resposta: "18h (dia das 6h às 18h)".

## Comportamento autorizado

- Dia: 06:00 até antes de 18:00. Noite: 18:00 até antes de 06:00. Usar o fuso operacional existente `America/Manaus`.
- Abas fixas na sequência canônica existente: Destaques, Lanches, Pizzas, Bebidas; demais categorias no expansor, sem exclusões.
- Configuração e período congelados após carregar as configurações na abertura do catálogo; mudanças de horário ou do gerente só afetam uma nova abertura.
- Inicialmente, Misto Quente e Bauru lideram os Destaques diurnos; X-Tudo Prime, Alvorada Burguer e as duas pizzas já destacadas lideram à noite. Os demais destaques cadastrados continuam acessíveis na vitrine.
- Lanches tradicionais: Misto e Bauru primeiro de dia; demais tradicionais antes deles à noite, respeitando os prioritários do gerente e os destaques existentes. Artesanais mantêm os destaques cadastrados primeiro.
- Pizzas: manter Salgadas/Doces e a entrada de dois sabores; exibir primeiro os sabores destacados dentro de cada grupo. Não inventar ranking por vendas: nesta etapa usar a seleção manual existente.
- Gerente pode ativar/desativar, alterar início do dia/noite e escolher/reordenar até oito produtos prioritários por período. Produtos escolhidos são unidos aos Destaques cadastrados sem duplicação. Configuração compartilhada persistida no backend, usando a proteção de gerente ativo e PIN já existente, sem alterar essa proteção.
- Desativada a organização por horário, usar somente os destaques cadastrados e a ordem estável existente. Disponibilidade, preços, receitas e preparo permanecem independentes do período.

## Evidências locais

- `src/pages/catalog/page.tsx`: regra anterior de quatro períodos em `catalogDaypartCategoryOrder`, congelada com `useState`; `FeaturedProducts` ordenava apenas os produtos com `featured`; `CategoryProducts` já separa LAN/ART; abas em `catalogCategorySlots`.
- `convex/catalog/alvoradaCatalogData.ts`: LAN-001 = Misto Quente; LAN-002 = Bauru; LAN-016/ART-002 e PIZ-S-004/PIZ-S-007 já são destacados. Associações por documentKey, sem inferência do nome.
- `convex/catalog/attendance.ts`, `convex/schema.ts` e `src/pages/dashboard/_components/CatalogAttendanceSettings.tsx`: infraestrutura persistida de ajustes compartilhados com gerente ativo e PIN. Acrescentar configuração opcional na mesma tabela sem modificar contatos.
- Esta aprovação substitui a reorganização de abas e os quatro períodos de DEC-CATALOGO-113 e a preservação dessa ordem contextual em DEC-CATALOGO-152 somente nesses pontos; preserva seus demais comportamentos e decisões.
- Linha de base anterior: `%TEMP%/alvorada-merchandising-dec210-before-contract.json`; versões anteriores de arquivos em `%TEMP%/dec210-before-*`.

## Validação

Cobrir limites de horário e fuso, virada da meia-noite, configuração congelada, ordenação estável sem mutação/duplicação, persistência entre gerentes, PIN/perfil e entradas inválidas. Executar build, contratos existentes e `npm run guard:all`. Não realizar staging, commit ou push.
