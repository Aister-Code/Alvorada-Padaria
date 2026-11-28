# DEC-CATALOGO-466 — rodapé no padrão do print

Status: approved_later. A aprovação direta do usuário foi: “agora sim, implemente esse padrão em todos os elegíveis, mantendo exatamente as proporções do print, e mostre o resultado no mobile. obs: o ajuda esta dentro da proporcao, as letras e numeros estao corretos com o print? nos elegivesis faca proporcional ao que esta configurado na tela, qq duvida pergunte aqui”.

Fontes verificáveis: [print enviado](466-referencia.jpg), [proposta integral aprovada](466-proposta-aprovada.html) e a aprovação acima. A proposta original está em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/rodape-padrao-print.html`.

## Composição aprovada

- Quantidade e ação na mesma faixa, com topo, base e altura iguais. A referência normal de 360 px usa altura de 84 px, quantidade compacta de no mínimo 121 px, espaço de 11 px entre grupos e respiro lateral de 13 px. A ação principal ocupa o restante; não igualar a largura da quantidade à ação.
- Ajuda integrada à direita, mas com foco e callback independentes. Na referência, tem 66 px de largura, ícone de 16 px ao lado do texto de 14 px, negrito. Preservar o divisor e o fluxo real da Ajuda.
- “Salvar alterações” completo em duas linhas, sem abreviar para “Salvar”. Preservar também os rótulos completos de solicitação/alteração já usados por cada fluxo e os nomes acessíveis existentes.
- Quantidade de 22 px/negrito, rótulo de 14 px/extranegrito e preço de 20 px/extranegrito. Aplicar as bases com `--catalog-text-scale` e com a tipografia monetária canônica já configurada. Não fixar a leitura Normal em uma tela configurada com leitura G. Altura e Ajuda acompanham a escala nativa.
- Quantidade em cinza muito claro, sem contorno forte; rodapé com a superfície da ficha, sem a faixa verde nas ações finais. Preservar as cores canônicas da marca, estados de foco/validação, temas e áreas seguras.

## Escopo e invariantes

Aplicar nos componentes canônicos compartilhados: CatalogActionBar, CatalogFooterHelp, CatalogItemQuantity, ProductSheet e PizzaBuilder. Conferir inclusão e edição de pizza simples, dois sabores, produtos, bebidas e peso, além dos consumidores do catálogo, PDV, mesas, encomendas e solicitações de alteração/troca. Os controles de quantidade em listas, adicionais e resumos, que não formam par com uma ação de ficha, preservam sua geometria própria. Checkout sem quantidade preserva o tamanho próprio; recebe a Ajuda compartilhada sem duplicação.

Em larguras menores e escalas maiores, compactar somente os respiros compartilhados necessários; manter rótulos completos, moeda inteira e alvos de toque. Preservar o fallback responsivo canônico quando valores/quantidades extremos excederem o espaço físico, sem cortar preços ou reduzir a fonte configurada.

Não alterar preços, opções cadastradas, quantidade/peso, limites, validações, cálculos, salvamento, mensagens nem autorizações. Reutilizar os componentes reais, sem variantes locais equivalentes. Mostrar o resultado real no mobile com dados locais e callbacks em memória.

Esta decisão substitui DEC-CATALOGO-465 quanto à geometria do rodapé e apresentação da Ajuda. Fontes complementares ativas: DEC-CATALOGO-454 (quantidade), DEC-CATALOGO-341 (camadas/controles compartilhados), DEC-CATALOGO-463 (rolagem e área útil), DEC-CATALOGO-261 (edição) e DEC-CATALOGO-464 (moeda inteira/fallback acessível).
