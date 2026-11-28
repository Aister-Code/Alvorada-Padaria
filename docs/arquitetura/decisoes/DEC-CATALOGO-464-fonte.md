# DEC-CATALOGO-464 — valor legível nos rodapés móveis

Status: approved_later.

Fonte: pedido explícito do usuário em 26/10/2026: “o botão incluir ficou com o valor quebrado em várias linhas no mobile, ajuste para ficar mais legível e mostre no visu, verifique em todos os elegiveis”. A captura [464-antes.png](464-antes.png) registra a regressão em viewport 319 px, leitura ampliada, tema escuro e aviso superior. A proposta anterior aprovada em [463-proposta-aprovada.html](463-proposta-aprovada.html) mostra Incluir e o valor inteiro em linhas distintas.

## Decisão aprovada

Manter o valor monetário inteiro em uma única linha no botão, com rótulo e valor organizados de forma legível. Reorganizar o rodapé canônico quando quantidade, ação e Ajuda não couberem na mesma linha; preservar fonte legível, controles canônicos, dimensões de toque, ajuda independente e integrada à ação, preço completo e sem cortes.

Aplicar ao componente compartilhado nas fichas de pizza simples/dois sabores e demais produtos, incluindo bebida/peso e edição/solicitação de alteração, em catálogo, PDV, mesas, encomendas e alterações/trocas. Conferir também o rodapé compartilhado da sacola/checkout e os valores do dock de montagem. Não modificar preços, cálculos, dados cadastrados, textos comerciais ou regras de inclusão/edição.

Validar no navegador em larguras móveis, leitura normal e ampliada, temas claro/escuro e valores maiores; mostrar a solução real no preview. Reutilizar CatalogActionBar, CatalogItemQuantity, CatalogFooterHelp e a tipografia de ação existentes.
