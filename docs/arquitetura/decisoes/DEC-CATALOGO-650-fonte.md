# DEC-CATALOGO-650 — Combo de composição fechada em campanhas do cardápio

Status: approved_later.

Visualize aprovado: `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/campanha-banner-combo.html`. O usuário autorizou a implementação com Produto único e Combo, quantidade por item e preço somado ou definido. Após a consulta sobre produtos que exigem opções, aprovou com “sim, pode” o combo fechado, com opções definidas pelo gerente e atualização pelo atalho do Redmi.

- Manter programação, arte, posições, capa e fluxo de produtos únicos das DEC-CATALOGO-647 a 649. Reutilizar busca, ficha, montador de pizza e validação comercial do cardápio para configurar componentes do combo.
- O cliente confere a composição e inclui o combo integralmente como uma linha na sacola. O servidor resolve os componentes com o catálogo vigente e valida a oferta antes de confirmar o pedido. Usa a soma ou o valor selecionado pelo gerente e identifica cada produto e configuração para preparo e atribuição comercial. O rateio conserva o total exato em centavos com o utilitário existente.
- Referências operacionais: `convex/catalog/bagResolver.ts`, `convex/catalog/campaignAttribution.ts`, `convex/operations/accountingContracts.ts` e os componentes e montagem usados pelo `OperationalProductPicker.tsx`.
