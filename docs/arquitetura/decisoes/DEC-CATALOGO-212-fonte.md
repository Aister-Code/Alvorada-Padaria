# DEC-CATALOGO-212 — Destaques demonstrativos e início da contagem real

Status: aprovado na conversa local de 2026-10-03.

## Fonte e aprovação

O usuário pediu manter somente os exemplos sugeridos até aqui, dois destaques por categoria com cinco ou mais produtos e um nas categorias com menos de cinco. Pediu controles no gerente para zerar as tags e contar a partir da instalação real.

Proposta apresentada e aprovada:

- Modo demonstração com exemplos já sugeridos e limites dois/um por categoria.
- Iniciar contagem real registra a data de início, retira tags demonstrativas e calcula Mais pedido pela quantidade em vendas pagas.
- Reiniciar contagem estabelece outra data inicial, preservando todos os pedidos e vendas.
- Promoção e Novidade continuam sob controle manual do gerente.
- Na operação real, exemplos permanecem sem tags até haver histórico, evitando esvaziar a vitrine.

Aprovação: "perefito, entendo como ótima solucao, pode implementear".

## Implementação autorizada e evidências

- Categorias são as sete categorias cadastradas em `alvoradaCatalogData.ts`: Lanches, Pizzas, Bebidas, Padaria, Porções, Caldos e Conveniência. Subgrupos visuais não criam novas categorias. Contar produtos ativos em categorias ativas.
- Limite inicial e máximo: dois para cinco ou mais produtos; um para um a quatro; zero em categoria vazia. Gerente pode reduzir ou desativar por categoria. Não preencher a demonstração com outros produtos escolhidos automaticamente.
- Exemplos iniciais são as prioridades aprovadas em DEC-CATALOGO-210 e os cinco produtos já destacados no cadastro. Limitar o conjunto por categoria sem duplicar; conservar os horários, abas e configuração congelada na abertura de DEC-CATALOGO-210/211.
- A busca no escopo Destaques e as tags nas demais superfícies usam a mesma seleção limitada e congelada da vitrine, sem voltar às flags demonstrativas antigas.
- Vendas reais: `vendas` com status paga e entidade ativa, vinculadas a pedidos pagos/ativos e itens ativos em `itensPedido`. Somar quantidade, não faturamento, desde a referência inicial. Pedidos abertos antes da referência não entram, mesmo que pagos depois, evitando que testes pendentes contaminem a instalação. Não contar adicionais como produtos independentes.
- Pizzas de dois sabores têm IDs/documentKeys das duas metades em `catalogSnapshot.pizzaConfiguration`. Dividir a quantidade entre os sabores para preservar o total vendido sem perder a segunda metade. Pizzas inteiras e demais itens contam a quantidade registrada.
- Ranking cumulativo desde a referência, por categoria, sem inventar estatística histórica. Desempate estável pela ordem do catálogo. Compartilhado pelo catálogo, como os ajustes existentes, sem alterar pagamentos ou criar vendas.
- Exemplos sem tags continuam somente nas categorias ainda sem histórico e sem seleção manual. Promoção/Novidade podem ser atribuídas ou removidas pelo gerente, respeitando o limite total da categoria. Tags demonstrativas por nome/featured deixam de ser usadas na operação real.
- Iniciar/reiniciar usam horário do servidor e exigem gerente ativo e PIN, como os ajustes existentes. Não ativar a contagem real neste preview: deixá-la disponível para a instalação na padaria.
- Esta decisão substitui somente a união ilimitada dos Destaques e a inferência de tags pela flag featured ou pelo nome em DEC-CATALOGO-210 e decisões anteriores. Preserva aparência e cores canônicas das tags, fotografias, preços, catálogo, formulários e registros financeiros.
- Evidência local: `convex/caixa/vendas.ts`, `convex/schema.ts`, `convex/catalog/contracts.ts`, `convex/catalog/attendance.ts` e componentes do catálogo/gerente existentes.
- Linha de base anterior: `%TEMP%/alvorada-highlights-dec212-before-contract.json`; cópias funcionais em `%TEMP%/dec212-before-*`.

## Validação

Testar limites 4/5 produtos, ausência de preenchimento arbitrário, exclusão de testes/cancelamentos, quantidade e metades, seleção manual, retirada de tags antigas, reinício sem exclusão financeira, PIN/perfil e congelamento da visita. Build, contratos do catálogo, `npm run guard:all` e revisão desktop/mobile. Sem staging, commit ou push.
