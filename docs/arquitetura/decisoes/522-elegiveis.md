# DEC522 — elegíveis e limites

1. Catálogo público /cardapio e /catalogo: faixa recolhida com todas as categorias em ordem congelada; expansão em duas linhas e lupa preservadas.
2. Seletor operacional: apenas adaptação para consumir a mesma rotina já aprovada, sem mudança adicional de layout ou comportamento. Seus testes existentes são protegidos e executados como regressão.
3. Teste estático público: somente as expectativas de categorias diretamente incompatíveis com a nova autorização. Nova rotina compartilhada recebe testes de comportamento.

Não alterar CategoryTab/CategoryExpander, cards, ProductSheet, PizzaBuilder, busca canônica, produtos, preços, dados, backend ou demais fluxos. A alteração da página pública deverá ficar restrita a importação/uso da rotina e markup/efeito da navegação de categorias. Preservar os cinco casos estáticos preexistentes.
