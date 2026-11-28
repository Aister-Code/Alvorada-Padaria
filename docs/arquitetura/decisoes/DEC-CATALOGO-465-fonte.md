# DEC-CATALOGO-465 — proporções canônicas do rodapé

Status: approved_later. Fonte: aprovação direta do usuário em 26/10/2026: “excelente, implemente essa proposta em todos os elegíveis, mantendo o padrão do cardápio, e mostre o resultado no mobile”. A proposta integral está em [465-proposta-aprovada.html](465-proposta-aprovada.html). A captura [465-antes.jpg](465-antes.jpg) mostra o desequilíbrio comunicado pelo usuário.

## Decisão aprovada

1. Retomar quantidade compacta à esquerda e Incluir/Salvar em destaque na mesma faixa, conforme a proposta. Manter 22 px proporcionais à escala, 01–09, alvos de toque de 44 px e todas as regras de quantidade/peso. O fundo da quantidade acompanha os 44 px, sem esticar até a altura da ação. Compactar somente o espaço interno do controle dentro da barra canônica.
2. A ação recebe o espaço restante, rótulo e preço em coluna e valor monetário inteiro. Reutilizar a tipografia monetária existente; rótulo da ação de item proporcional a 15 px como na proposta. Preservar textos completos de edição/solicitação e permitir quebra natural do rótulo longo. Valores e validações permanecem completos.
3. Ajuda compacta integrada no extremo direito com ícone sobre Ajuda, mantendo o texto visível, ação/foco independentes e no mínimo 44 px de toque. Largura 54 px no controle compacto e 44 px na faixa menor; dimensões conforme proposta. O placement dock sem quantidade mantém sua geometria vigente.
4. Compartilhar a correção em CatalogActionBar/CatalogFooterHelp/CatalogItemQuantity, PizzaBuilder e ProductSheet: catálogo, PDV, mesas, encomendas, edição e alterações/trocas; conferir sacola/checkout e dock de montagem. Preservar as cores e superfícies próprias já existentes de cada ficha.
5. Usar a mesma distribuição para pizza simples/dois sabores, produto, bebida, peso e edição, em dia/noite, normal/G, 320/360/390 px e com área útil reduzida pelo teclado. Preservar o valor completo e acessibilidade nos casos extremos que precisem de mais espaço, usando somente o fallback responsivo compartilhado.
6. Não alterar cálculo, opções cadastradas, regras comerciais, gravações, mensagens, ajuda operacional nem fluxos do pedido. Mostrar o resultado real no mobile.

A decisão substitui a distribuição regular introduzida em DEC-CATALOGO-464; preserva moeda inteira. Fontes canônicas: DEC-CATALOGO-341 (camada/rodapé/Ajuda compartilhados), DEC-CATALOGO-454 (quantidade 22 px e dois dígitos), DEC-CATALOGO-463 (composição aprovada e área útil), DEC-CATALOGO-261 (edição).
