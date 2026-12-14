# DEC-CATALOGO-457 — Quantidades exibidas com dois dígitos e unidade clara

Fonte humana nesta conversa em 25/10/2026:

> eu quero que o numero de itens qndo for menor q dez tenha um zero antes, como a regra do pdv - tbm estender para elegiveis - compreendeu?

Depois, o usuário perguntou se o x era necessário porque o considerou confuso. Foram apresentadas três opções: `01 un. (recomendado)`, `Qtd. 01` e `Somente 01`. O usuário respondeu **1**, escolhendo a primeira. A proposta explicitava `01 un. · R$ 60,00` nas linhas, `01 item / 02 itens` nos resumos e `0,250 kg` nos pesos.

## Regra aprovada

1. Quantidades estruturadas de produtos inteiros passam a usar `01 un.` até `09 un.`, substituindo x/× usado como sufixo de quantidade. A partir de 10, manter os dígitos normais. Zero continua zero; não criar quantidade fictícia.
2. Contagens de itens em resumos e cartões seguem `01 item`, `02 itens` etc. Conservar significado da contagem, singular/plural, dados e comportamento existentes.
3. Reutilizar `catalogQuantityPresentation` para formatar somente apresentação. Não alterar o valor numérico enviado ou recebido, cálculos, preços, documentos de pedido, cadastro, identidade de linhas, histórico armazenado ou validações. A DEC454 continua válida para os controles e sua tipografia; esta decisão estende os dois dígitos às leituras equivalentes.
4. Aplicar às superfícies compartilhadas de revisão do pedido, cupom/lista de itens, sacola, cartões/detalhes, mesas, conferência, correção/troca, acompanhamento e produção, dia/noite. Quantidades de adicionais geradas a partir de números seguem o mesmo formato; não interpretar nem reescrever texto livre ou rótulos históricos já armazenados.
5. Pesos com metadado kg conservam o formatador de três casas e a unidade kg. Projeções legadas com valor fracionado e sem unidade conservam o numeral sem presumir unidade. O novo sufixo un. é aplicado a quantidades inteiras; não inferir peso a partir do nome do produto.
6. Contadores de avisos, mensagens, agenda, quantidade de pedidos/setores, números de pedido/mesa/ficha, datas, preços e parcelas não são quantidades de produtos e permanecem inalterados. Não modificar impressões, mensagens enviadas ou textos gerados no backend; o escopo é a apresentação nas telas e seus rótulos acessíveis.
7. Preservar fotos/busca/nomes e inclusão direta das DEC453–456, ações e estilo atuais. Não aumentar fontes nem criar caixas/linhas para esta mudança. Atualizar o preview isolado sem gravações reais.

## Evidências locais

- `457-estado-atual.jpg`: print fornecido pelo usuário da tela Revisar pedido com quantidade `1x`, Pizza G - Moda Alvorada, tamanho, retiradas e observação.
- `src/pages/venda/_components/OrderReview.tsx`: reutiliza Carrinho somente de leitura, que chega ao `OrderItemCard` e ao formatador antigo de quantidade.
- `src/pages/catalog/_components/OrderItemCard.tsx` e `OperationalSaleReceipt.tsx`: leituras canônicas de quantidade/preço; o segundo também converte x para × no modo compacto.
- `src/pages/catalog/_components/OrderSummaryCard.tsx`, `OrderItemsPreview.tsx` e `src/pages/catalog/page.tsx`: contagens equivalentes de itens, preservando suas fontes.
- `src/pages/catalog/_components/catalogQuantityPresentation.ts`: regra 01–09 existente para controles, fonte única a reutilizar.
- `convex/catalog/saleQuantity.ts`: formatador de peso e cálculos existentes. Este arquivo e os handlers/backend permanecem protegidos.
- `src/pages/catalog/_components/checkoutBag.ts`, ProductSheet e PizzaBuilder: resumos de adicionais montados a partir de quantidades numéricas; preservar os textos livres recebidos.
