# DEC-CATALOGO-325 — Ajuda única nas etapas com botão inferior

## Aprovação explícita

Pedido do usuário em 2026-10-09, nesta conversa:

> verifique na tela de escolha dos sabores da pizza de doissabvores tem o ajuda no topo lado direito, porem o botao ajuda oficial estah no rodapeh como padrao. verifique onde mais esta com esse ajuda duplicado e ajuste. liste antes de ajustar por favor, mas apenas ajuste o botao ajuda, correto?

## Evidência verificável e lista comunicada antes da alteração

- Screenshot anterior: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/sabores-antes.png, LAN /cardapio, 390 × 844, dia.
- src/pages/catalog/page.tsx:2646 e :2663 forneciam Ajuda superior sempre que não suprimida.
- src/pages/catalog/page.tsx:2732-2738 também renderizava a Ajuda inferior contextual quando a ficha de produto ou pizza não possui faixa inferior.
- src/pages/catalog/_components/PizzaBuilder.tsx:1697, :1837, :1911 e heróis compartilhados consomem esse controle superior. A faixa de preço da pizza é marcada com data-catalog-bottom-dock.
- Conferência no navegador: pizza de dois sabores no tipo, tamanho e escolha inicial da primeira metade mostra duas Ajudas. Após escolher um sabor, a faixa de preço aparece e só a superior permanece. Vale também para doces pela mesma montagem compartilhada.
- Conferência no navegador e código: pizza individual, ficha do X-Tudo Prime, Sacola e etapas de checkout possuem uma única Ajuda; não foram encontradas duplicidades persistentes.
- Lista comunicada na conversa antes de editar: (1) início da pizza de dois sabores; (2) etapas seguintes sem duplicidade; (3) demais produtos e checkout sem duplicidade.

## Escopo autorizado

Suprimir somente a Ajuda superior quando a Ajuda inferior contextual já é elegível. Aplicar a mesma regra ao fornecimento compartilhado de Ajuda para pizza e produto, em dia e noite, evitando duplicidade em etapas equivalentes. Preservar o botão inferior, seu estilo, seu conteúdo e a abertura do painel. Nas telas sem duplicidade, conservar a única Ajuda existente. Não alterar títulos, imagens, preços, CTAs, seleções, geometria, fluxo ou regras comerciais.

Esta correção específica atualiza apenas a exibição simultânea de Ajuda descrita anteriormente em DEC-CATALOGO-319; suas demais decisões permanecem válidas. Não reposicionar controles únicos nem reintegrar Ajuda ao CTA de compra.
