# DEC-CATALOGO-463 — validação

Implementação da proposta [463-proposta-aprovada.html](463-proposta-aprovada.html), aprovada pelo usuário em 26/10/2026. Decisões usadas: DEC-CATALOGO-462, DEC-CATALOGO-461, DEC-CATALOGO-261, DEC-CATALOGO-454, DEC-CATALOGO-460, DEC-CATALOGO-463.

## Telas concluídas

1. Confirmação da primeira/segunda metade: dock medido com ResizeObserver, área visual útil e rolagem do próprio montador; botão inteiro e espaço de respiro.
2. Observação: revelar antes do brilho coral por 1,8 s; duas pulsações no contorno e título canônico, contorno estático com movimento reduzido, campo opcional e sem foco automático. Metades confirmadas sem repetição do preço; escolhas mantêm valores.
3. Cupom PDV e itens da mesa: quantidade, nome, nota e subtotal, sem unitário complementar.
4. Revisão e sacola editável do PDV: subtotal registrado uma vez; edição, quantidade, nota e confirmação preservadas.
5. Sacola pública e revisão do checkout: subtotal da linha, com atualização ao mudar quantidade; preço de escolha e de edição por kg preservado.
6. Consulta, acompanhamento e encomendas: componente compartilhado usa totalCents registrado.
7. Histórico de alterações: subtotal da linha, inclusive zero nas propostas de retirada total.
8. Cancelamentos: produtos e valores originais preservados; cálculo visual a partir do snapshot quando não há total explícito. Produção permanece sem preços.

## Validação

203 testes aprovados em 14 arquivos (resultados finais deduplicados em 463-auditoria.json). Tipagem TypeScript aprovada. ESLint sem erros; um aviso pré-existente sobre ledger.current no cleanup de OrderCancellations. npm run guard:all aprovado; repetido ao finalizar os documentos.

- src/pages/presencial/TablesPanel.test.tsx: 32 aprovados.
- src/pages/venda/cart.test.tsx: 12 aprovados.
- src/pages/catalog/_components/OperationalSaleReceipt.test.tsx: 4 aprovados.
- src/pages/encomendas/EncomendaForm.test.tsx: 1 aprovados.
- src/pages/operations/OrderCancellations.test.tsx: 16 aprovados.
- src/pages/operations/OrderChanges.test.tsx: 51 aprovados.
- src/pages/catalog/_components/OperationalItemCard.test.tsx: 2 aprovados.
- src/pages/catalog/_components/OrderItemCard.test.tsx: 4 aprovados.
- src/pages/catalog/_components/OrderItemsPreview.test.tsx: 20 aprovados.
- src/pages/catalog/_components/OrderReviewQuantity.test.tsx: 8 aprovados.
- src/pages/catalog/_components/OrderTracking.test.tsx: 40 aprovados.
- src/pages/venda/_components/OrderReviewEditor.test.tsx: 2 aprovados.
- src/pages/catalog/_components/PizzaBuilder.test.tsx: 6 aprovados.
- src/pages/catalog/_components/pizzaViewport.test.ts: 5 aprovados.

## Conferência visual

- Confirmação das duas metades acima do dock em criação no PDV.
- Observação depois de visível; título e campo com brilho; sem foco automático.
- Cupom 02 unidades, nota Teste, subtotal e total R$ 100,00, sem R$ 50,00 unitário.
- Revisão -> editar -> salvar -> revisão preserva quantidade 02, nota e total.
- Catálogo público: duas unidades de Misto Quente R$18; três unidades R$27; item de teste removido sem enviar pedido.
- Mesa no tema escuro com aviso persistente e leitura ampliada; CTA inteiro acima do dock; observação visível.

A conferência noturna em viewport 319 × 704, aviso superior e leitura ampliada mediu botão de 44 px, inferior em 630,375 e início do dock em 646,609: folga de 16,234 px, com reserva real de 58 px.

Evidências locais: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa463/ (capturas 01 a 08, relatórios Vitest, geometria e guard-all.log). A sacola pública foi conferida no catálogo real e limpa após o teste; pedidos operacionais foram simulados em memória em /.codex/qa/463-mobile.html, com gravações externas bloqueadas.

A linha de base foi registrada antes da implementação, preservando 2059 entradas preexistentes. Não houve staging, commit ou push. Não houve alteração de dados comerciais ou backend.
