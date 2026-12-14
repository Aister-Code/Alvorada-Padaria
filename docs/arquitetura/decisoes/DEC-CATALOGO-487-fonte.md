# DEC-CATALOGO-487 — Ênfase nos rótulos de personalização

## Fonte e aprovação

Em 29/10/2026, o usuário perguntou: “as palavras 'retirada' e demais elegiveis, poderiam ganhar um tom a mais de destaque na cor para serem visualmente diferenciadas na tela expandida, o q vc acha disso?”. A proposta foi destacar apenas os rótulos, com a cor de ênfase existente e leve seminegrito, mantendo o conteúdo no cinza atual e a ficha clean; aplicar a Retiradas, Adicionais, Observação, Borda e Tamanho quando presentes; 1ª metade e 2ª metade mantêm hierarquia de subtítulos; contraste equivalente em dia/noite, sem aumentar fontes ou ocupar mais espaço. O usuário aprovou: “implemente”. Esta aprovação autoriza registrar o contrato, a decisão e a linha de base e implementar essa proposta.

Evidências locais: OrderItemCard.tsx:114–151,229–271 já separa os rótulos estruturados dos valores; OperationalSaleReceipt.tsx:86–90 apresenta notas planas, geradas por presencialSaleLine.ts e OrderChanges.tsx:598–638 e TablesPanel.tsx:1253–1277. OrderItemsPreview.tsx:162, presencial/page.tsx:1210 e venda/_components/OrderReview.tsx:88 têm Observação explícita. catalog/page.tsx:4250–4340 tem detalhes expandidos do carrinho público. src/index.css:60–84 define a ênfase oliva existente em --accent/#685c20; linhas115–136 fornecem os tokens noturnos, inclusive --accent/#b8c9a4. Evidência visual anterior: qa-itens-vigentes-486/mobile-dia-vigente.png e mobile-noite-vigente.png no diretório externo de evidências.

## Regras aprovadas

- Uma única apresentação canônica dos rótulos usa font-semibold e a cor --accent já existente, herdando tamanho, altura de linha e espaços. Manter valores e composição no tom atual e preservar os subtítulos das metades/grupos. Não criar fundo, chip, ícone, controle, nova linha ou cor paralela.
- Aplicar aos rótulos existentes nas fichas expandidas e equivalentes compartilhados, revisão e histórico, incluindo Presencial/Balcão/PDV, Mesas, Delivery, Encomendas, Financeiro e detalhes expandidos do carrinho/Cardápio quando presentes. Não alterar campos de edição ou títulos de etapas.
- As notas compactas recebem metadados de apresentação derivados das partes estruturadas já disponíveis; conservar a string note exata usada pelas edições e não classificar palavras digitadas livremente por regex. Sem label novo em nota que antes não o possuía. Se metadados não corresponderem à nota atual, apresentar a string intacta. Não inserir HTML a partir dos dados.
- Preservar escolhas/quantidades/notas, borda/tamanho, metades, títulos únicos da DEC-CATALOGO-486, ativos/histórico e autorização; sem mudanças de preço/total/cálculo, preparo, etapa, pagamento, contadores, rolagem, backend, schema, dados reais ou ambiente.
- Verificar componentes reais com dados em memória em dia/noite e mobile/desktop, mais preservação de texto e edição em testes pertinentes. Executar tipos, lint, formato e npm run guard:all. Sem staging, commit ou push.
