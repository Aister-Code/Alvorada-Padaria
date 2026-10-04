# DEC-CATALOGO-220 — Título de edição por tipo de produto

Status: approved_later. Fonte: conversa local de 2026-10-04.

O usuário propôs substituir Editar produto por Editar e o tipo: "editar lanche, editar pizza, caldo". A recomendação apresentada foi Editar lanche, Editar pizza, Editar caldo, Editar porção e Editar bebida, mantendo o nome específico do produto em destaque abaixo. Após verificar que o título antigo ainda era servido nas duas prévias, o usuário aprovou: "entendi, aprovado entao, implente".

## Escopo aprovado

- Alterar somente o título contextual de edição de `ProductSheet`, usando um resolvedor central para os cinco tipos aprovados. `PizzaBuilder` já exibe Editar pizza e mantém esse título nas pizzas de um e dois sabores.
- Usar identificação explícita já disponível em productType, catalogProductType ou productKind para os tipos aprovados. Preservar o reconhecimento de pizza e variantes explícitas da DEC-CATALOGO-100 e a configuração de pizza quando disponível.
- Para os 59 produtos documentais atuais, resolver pelo documentKey exato no namespace CATALOG-ALVORADA: LAN/ART são lanches, PIZ-S/PIZ-D são pizzas, CAL são caldos, POR são porções e SUC/BEB/CER são bebidas. Fonte verificável: `convex/catalog/alvoradaCatalogData.ts`, documentalId, categoryCode e documentKey de cada produto; `catalogProductImages.ts` confirma os vínculos existentes.
- Não classificar por palavras no nome. Calabresa pode ser pizza ou porção e deve seguir sua identidade documental. Produtos sem identificação conhecida preservam Editar produto, sem classificação inventada.
- Preservar nome específico, estilos, posição, dimensão, retorno à Sacola, formulário, preços, configurações, ajuda, cancelamento e salvamento. Sem backend, schema, cadastro ou imagens alterados.
- Conferir a versão servida nas portas 5173 e 5174; nenhuma publicação externa é necessária para as prévias locais.

## Validação

Testar classificação dos 59 produtos contra a categoria documental e casos de identidade explícita, pizza configurada, nomes ambíguos e identidade desconhecida. Atualizar o contrato do título substituído; executar contratos, build e `npm run guard:all`. Revisar uma edição mobile real na prévia usando item temporário da Sacola sem enviar pedido, verificar as duas portas e restaurar a prévia. Linha de base anterior em `%TEMP%/alvorada-dec220-before-contract.json`, ProductSheet anterior em `%TEMP%/dec220-before-product.tsx`. Sem staging, commit ou push.
