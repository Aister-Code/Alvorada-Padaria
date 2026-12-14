# DEC-CATALOGO-461 — editar a revisão com as fichas do catálogo

## Fonte humana

Conversa de 26/10/2026. O usuário mostrou a revisão do PDV com uma Pizza P Tradicional, quantidade 02, retiradas e observação, e perguntou por que Editar voltava à lista em vez de abrir a edição. A inspeção confirmou `OrderReview.tsx` usando `onClose` tanto no X quanto em Editar.

O usuário esclareceu:

> mas a tela de edicao nao é conforme a edicao no catalogo? possiblitando editar os itens e quantidade?

Após a confirmação de que as mesmas fichas do catálogo seriam reutilizadas, pediu a prévia corrigida e aprovou:

> excelente, implemente

Aprovação refere-se à prévia `pdv-edicao-catalogo.html`, cuja cópia integral está em [461-proposta-aprovada.html](461-proposta-aprovada.html). Ela substitui a proposta simplificada anterior `pdv-editar-direto.html`.

## Comportamento aprovado

1. Editar e fechar revisão são ações distintas. Em um item, abrir diretamente sua ficha preenchida. Em vários itens, abrir sacola editável no padrão canônico, com quantidade, lápis e retirada de cada linha.
2. O lápis usa `OperationalItemEditor` com `PizzaBuilder`/`ProductSheet` reais e escolhas atuais: quantidade, tamanho, sabores, opções, retiradas, adicionais e observação conforme o produto. Não inventar opções ausentes, recriar controles ou adicionar confirmação intermediária.
3. Conservar o rascunho da sacola enquanto se edita uma ficha. Cancelar uma ficha mantém o rascunho anterior; cancelar a sacola mantém o pedido gravado. Sem gravações apenas por abrir, pesquisar ou mudar opções no rascunho.
4. Salvar grava as alterações do conjunto em uma transação, revalidando sessão/unidade, linhas/revisões, preços e disponibilidade, trabalho enviado e pagamento já registrado. Falha não grava parte do conjunto; resposta perdida conserva a mesma intenção/ID para tentar novamente.
5. Após sucesso, voltar à revisão autoritativa atualizada. Confirmar pedido continua sendo uma ação separada. A revisão anterior não pode enviar o pedido depois de uma mudança.
6. Aplicar aos canais/modalidades que compartilham a revisão do PDV, em desktop/mobile e dia/noite. Os demais editores operacionais já abrem edição e conservam seu fluxo.
7. Reutilizar os componentes, fotos aprovadas, quantidades/kg e feedback canônicos. Linhas anteriores sem configuração não recebem escolhas inventadas; usam o editor canônico de quantidade/observação.
8. Validar em testes e preview isolado, sem operar pedidos comerciais. Sincronizar somente a instância de backend local já existente, se necessária para o preview; sem migração, código gerado, env, nuvem, staging, commit ou push.

## Evidências locais

- `src/pages/venda/_components/OrderReview.tsx` e `src/pages/venda/page.tsx`: origem do problema e controle da revisão/edição/retentativa.
- `OperationalItemEditor`, `PizzaBuilder`, `ProductSheet`, `OrderItemCard`, `OperationalItemCard`, `CatalogItemActions` e `Carrinho`: fichas e primitivos canônicos.
- `convex/venda/cart.ts`, `lineEdits.ts`, `configuredItems.ts` e `presencialUtils.ts`: autorização, resolução comercial, revisão, edição e idempotência existentes.
- DEC261, DEC453, DEC454 e DEC460: revisão/sacola, imagens, quantidade e mensagens preservadas.
