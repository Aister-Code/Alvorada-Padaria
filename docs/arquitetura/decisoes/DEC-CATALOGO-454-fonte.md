# DEC-CATALOGO-454 — Quantidade legível e dois dígitos nos controles

Aprovação humana nesta conversa em 24/10/2026:

> Aprovado, registre a decisão e implemente a quantidade em 22 px e negrito, com 01 a 09, nos controles equivalentes do catálogo, PDV, mesas e editores, dia e noite, preservando o formato dos pesos. Atualize o preview mobile.

## Proposta textual aprovada

1. Quantidade em 22 px e negrito, acompanhando a escala de leitura do sistema.
2. Dois dígitos para unidades de 01 a 09; 10, 15, 100 e demais quantidades seguem normalmente.
3. Número centralizado e algarismos com largura estável, mantendo áreas confortáveis de toque para menos e mais, sem novas bordas.
4. Campos digitáveis selecionam o valor inteiro ao receber foco. A apresentação com zero é retomada ao sair do campo, sem completar a entrada durante a digitação nem alterar os valores numéricos.
5. Controles equivalentes de catálogo, sacola, PDV, mesas, editores e adicionais de pizza usam apresentação compartilhada, dia e noite. Pesos conservam formato e precisão existentes, como 0,250 kg.

## Fontes locais e preservação

- `src/pages/catalog/_components/CatalogItemActions.tsx`: CatalogItemQuantity, compartilhado por ProductSheet, PizzaBuilder e sacola. Preservar controles, limites, leitura e pesos.
- `src/pages/catalog/_components/OperationalQuantityField.tsx`: campo compartilhado no lançamento do PDV/mesas e nos editores de linha. Reutilizar também nos campos equivalentes de edição comercial/troca, conservando rótulos, conversões e handlers existentes.
- `src/pages/catalog/_components/PizzaBuilder.tsx`: seletor de quantidade de adicionais. Reutilizar o controle canônico, preservando mínimo e máximo definidos pelo grupo/adicional.
- `src/pages/catalog/page.tsx`: `--catalog-text-scale` é a escala existente; a base de 22 px deve acompanhá-la. Nenhuma mudança global da escala está autorizada.
- `convex/catalog/saleQuantity.ts`: validação e cálculos de unidade/peso permanecem íntegros. A formatação de exibição não altera preços, totais, dados persistidos ou precisão de gramas. Zero usado para retirada em edição comercial conserva sua validade específica; campos vazios ou inválidos não viram 01 automaticamente.
- DEC-CATALOGO-301 (peso), DEC-CATALOGO-319 (controles canônicos), DEC-CATALOGO-446 (lançamento) e DEC-CATALOGO-453 (fotos) permanecem preservadas.

## Limites do escopo

Alterar somente controles de quantidade de produto. Contadores de avisos, identificação/numeração de pedidos e mesas, preços, datas, quantidades narrativas de relatórios e recibos não são controles e conservam sua apresentação. Não criar nova política de autorização, modificar estoque, quantidade mínima de venda ou limites de adicionais. Preview com componentes reais e gravações externas bloqueadas.
