# DEC-CATALOGO-326 — Sabores expandidos com imagem compacta

## Aprovação explícita

Pedido do usuário em 2026-10-09, nesta conversa:

> faça mais um ajuste, apos escolher o tamanho a tela de escolha de sabor abre, porem eu gostaria que ela expandisse ate o limite da tela acima, reduzindo a imagem do cabecalho da pizza, pra ficar do tamanho do cabecalho da tela inicial do menu. assim teriamos mais opcoes de pizzas visiveis, porem a segunda metade ficaria onde esta, no inicio do rodape para que a escolha doo segundo sabor ficasse evidente. conseguiu compreender?

## Fontes verificáveis antes da edição

- src/pages/catalog/page.tsx:3082: banner inicial com altura de 114 px.
- src/pages/catalog/_components/PizzaBuilder.tsx:3536: imagem da montagem dupla com 232 px; :3989: lista limitada a 224 px; :3461-3465: indicação existente da segunda metade; :3286-3291: reservas existentes do rodapé e ancoragem.
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa326/antes.png e antes.json: preview LAN de 390 × 844, dia. Imagem no topo com 232 px, lista de 484 a 708 com 224 px; indicação da segunda metade de 708 a 764,5 px; Ajuda inferior fora da lista.

## Escopo aprovado

1. Na pizza de dois sabores, após selecionar o tamanho e entrar nos sabores, compactar a imagem para os mesmos 114 px do banner inicial. Manter imagem ampla nas escolhas globais iniciais.
2. Na escolha da primeira metade antes de concluir a sequência, usar a altura disponível para a lista de sabores com rolagem própria. Abrir no topo. Preservar a busca, itens, imagens, preços e seleção. Reutilizar os componentes existentes de imagem, divisória e lista.
3. Manter a indicação pendente da segunda metade ao início da área inferior, visível junto ao rodapé. Reutilizar a reserva de 76 px já adotada pela montagem, com safe-area, para evitar sobreposição com Ajuda ou preço. A área adapta-se à altura do celular.
4. Aplicar a mesma geometria em dia e noite, salgada e doce. A segunda escolha conserva a rolagem existente da ficha, com imagem compacta, para acomodar o resumo da primeira metade em celulares menores. A expansão flexível corresponde à tela inicial de sabores solicitada. Preservar rolagem das personalizações, confirmação das metades, opcionais, revisão, Ajuda única e regras comerciais.

Este pedido atualiza somente a geometria anterior da imagem e listas da montagem dupla. Não altera os demais produtos, checkout, permissões ou dados. As correções anteriores de Ajuda e fluxo permanecem.
