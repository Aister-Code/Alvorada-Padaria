# DEC-CATALOGO-462 — alinhar opções do PDV e catálogo

## Aprovação e evidências

Em 26/10/2026, após a auditoria dos 186 produtos e das telas reais, o usuário solicitou: “implemente os ajustes”. A auditoria está preservada em `462-auditoria.json`. O usuário confirmou também: “Usar somente as opções já cadastradas”.

Foram aprovados os cinco ajustes apresentados: preço do X-Bacon divergente entre canais; ausência de acesso à montagem de dois sabores no PDV; Californiana exibida como salgada apesar do cadastro doce; inclusão rápida de Misto Quente e X-Bacon pulando a ficha; edição do cupom exigindo uma etapa para abrir as opções completas.

## Implementação autorizada

1. Usar a política comercial já existente de `determineProductSellability` e preço estruturado confirmado, preservando fallback legado elegível. As consultas públicas/operacionais devem entregar o mesmo preço efetivo. Não editar os preços comerciais armazenados: X-Bacon tem `basePrice` confirmado 18 e `price` antigo 26.
2. Expor o tipo ativo da pizza cadastrado em `pizzaConfigurations`, usando-o antes da heurística legada de nome/ingredientes. Californiana é doce. Preservar compatibilidade e validação dos sabores no servidor.
3. Expor a presença de personalização ativa nas consultas compartilhadas. O catálogo deve abrir `ProductSheet` quando houver retiradas/upgrades/grupos ativos, como já faz o PDV; a inclusão simples continua disponível para itens sem escolhas comerciais.
4. Oferecer no resultado da busca do PDV o componente canônico `PizzaTwoFlavorsEntryCard` usado no catálogo quando a busca tiver intenção de pizza ou retornar pizzas. Abrir o mesmo `PizzaBuilder` em modo double; conservar M/G, tipos, limites, regras e preços existentes. Não criar cadastro de produto artificial ou controles locais equivalentes.
5. No cupom do PDV, abrir diretamente `OperationalItemEditor` para linhas configuradas. Linhas antigas sem configuração mantêm o editor canônico compatível de quantidade/observação. Preservar a retirada usando `CatalogItemRemove` no slot canônico de ações do cabeçalho e a confirmação existente, sem perder a ficha quando a retirada for cancelada. Preservar rascunhos, feedback e retentativa com o mesmo ID. A revisão ajustada por DEC461 permanece.
6. Usar somente as opções comerciais cadastradas. Não criar adicionais ou bordas de pizza, preços, limites, variantes, receitas ou migrações. As duas interfaces continuam recebendo os mesmos vínculos comerciais.
7. Testes isolados e conferência visual em desktop/mobile e dia/noite, sem pedidos comerciais. Sincronizar somente o backend local já existente com URL explícita, código gerado desativado e sem alteração de env, schema ou dados. Sem staging, commit ou push.

## Fontes verificáveis

- `462-auditoria.json`: comparação de consultas, contagens, cinco achados e referências de código/capturas.
- `convex/catalog/helpers.ts`, `bagResolver.ts`, `list.ts`, `products.ts` e `customizations.ts`: preços, tipos e opções comerciais atuais.
- `src/pages/catalog/page.tsx`, `catalogPizzaProducts.ts`, `OperationalSaleEntry.tsx`, `OperationalItemEditor.tsx` e `src/pages/venda/page.tsx`: fluxos auditados.
- `PizzaTwoFlavorsEntryCard`, `PizzaBuilder`, `ProductSheet`, `CatalogItemRemove` e slots `editHeaderActions`: componentes canônicos reutilizados.
- DEC261, DEC454, DEC460 e DEC461: regras comerciais/revisão, quantidades, feedback e edição preservados.
