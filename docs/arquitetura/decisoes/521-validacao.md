# DEC521 — validação e preservação do catálogo

Somente OperationalProductPicker.tsx e seu teste receberam alterações funcionais. A localização desses arquivos no diretório catalog não muda seu uso exclusivamente operacional. A página pública e seus componentes permanecem protegidos, sem exportação, extração ou refatoração.

## Resultado

- A faixa principal mantém categorias e expansor canônicos; a faixa expandida oferece a lupa. Ao abrir a pesquisa, o campo canônico substitui as categorias. Limpar conserva campo/foco; Fechar restaura categoria e foco na lupa, ou na categoria ativa quando a pesquisa veio da seleção inicial. As instâncias mantêm termo/expansão independentes.
- Os resultados digitados ficam agrupados por categoria. Cards ProductCard e entrada de duas metades são reutilizados; não foi duplicado o componente privado de pizza. Removida somente a grade de duas colunas do seletor; desktop e mobile mantêm uma coluna e os tokens/proporções existentes.
- Mantidos filtros, nomes contextuais, produto restrito/elegível, gate de pedido, preços, personalizações, quantidade, disabled, erro/retry, idempotência e retorno direto da inclusão. Busca aproximada e OperationalSaleEntry não foram alterados.
- Cobertura pelo seletor comum: OrderChanges em Balcão/PDV, Mesas, Delivery/Atendimento/Cardápio e Encomendas, EncomendaForm e OrderItemExchange. Os chamadores continuam protegidos.

## Verificações

- 131 testes pertinentes aprovados em 5 suítes, incluindo 27 do seletor e testes de inclusão/edição, encomenda, troca e campo canônico.
- A suíte estática pública possui 69 testes: 64 passaram e cinco expectativas antigas falharam em estilos de fechamento/retorno e no editor de produto. O catálogo e esses testes não foram alterados. Os mesmos cinco casos foram reproduzidos numa cópia externa dos insumos da baseline, incluindo o registro de decisões anterior; hashes/estado Git limpo comprovam identidade dos demais insumos. Não foram atualizadas expectativas nem corrigidos arquivos públicos nesta tarefa. Relatórios public-baseline-tests.json, public-baseline-comparison.json e public-input-hashes.json em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-seletor-operacional-521.
- Lint/Prettier aprovados nos dois TSX alterados; semântica do arquivo produtivo com opções do projeto: zero diagnósticos. Não é build global.
- Conferência com componentes reais e dados isolados: mobile dia, pesquisa por cal com grupos Caldos/Pizzas/Lanches/Porções, Limpar/Fechar e foco; mobile noite/fonte ampliada; desktop 1280px com cards de 409px alinhados na mesma coluna. Sem salvar/incluir pedidos reais. Capturas em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-seletor-operacional-521.
- Cinco arquivos públicos representativos conferidos por SHA-256 antes/depois: página, busca, ação do X, ProductSheet e PizzaBuilder, todos intactos. Demais arquivos protegidos comparados pelo guard obrigatório.
- Atalho https://padaria.local:5173/?v=521 serve a raiz e o seletor atualizado por HTTPS, status 200 e certificado validado. Nenhuma alteração de backend, catálogo, preço ou dados reais.
- Contrato/baseline DEC520 preservados em before/.codex, estado anterior em pre-task.json; baseline DEC521 capturada antes do código, sem redefinição posterior. npm run guard:all no fechamento, resultado em guard-all.log e closure.json. Sem staging, commit ou push.

Decisões usadas: DEC-CATALOGO-521, DEC-CATALOGO-520, DEC-CATALOGO-503, DEC-CATALOGO-455, DEC-CATALOGO-488.

## Continuação aprovada — categorias horizontais

- Faixa recolhida com todas as categorias cadastradas em rolagem horizontal; chevron permanece no slot fixo. Expandir divide o mesmo conjunto em duas linhas sem duplicação. Cada linha comporta o conteúdo por rolagem horizontal, sem quebrar nomes e sem alterar CategoryTab/CategoryExpander. A lupa continua fixa na segunda linha.
- Máscara discreta nas bordas somente quando existe continuação fora da área visível. Seleção, recolhimento, retorno da busca e redimensionamento revelam a opção ativa usando apenas scrollTo com left; sem top ou scrollIntoView. Exploração horizontal não troca seleção nem volta automaticamente à opção ativa.
- Home/End e setas horizontais movem o foco com preventScroll; Enter/Espaço mantêm a seleção nativa dos botões. Toque e rolagem horizontal nativos preservados; nenhum gesto vertical foi interceptado. Altura de controles, nomes, fontes, cores, cards e editores canônicos preservados.
- 134 testes pertinentes aprovados em 5 suítes, incluindo 30 do seletor, geometria horizontal, ausência de duplicação, seleção/foco, exploração e regressões de inclusão/edição/troca/busca. Lint e formatação aprovados nos dois TSX; semântica do arquivo produtivo: zero diagnósticos, sem build global.
- Conferência com componentes reais e dados isolados: mobile dia, Conveniência selecionada ao fim da faixa, expansão/recolhimento; chevron manteve left=252px, a seleção permaneceu e o corpo ficou em scrollTop=0. Gesto horizontal moveu a faixa de 291 para 0 sem trocar a seleção. Mobile noite/fonte ampliada e desktop também conferidos. Capturas/medições em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-categorias-horizontais-521.
- Cinco arquivos públicos representativos conferidos por hash permanecem intactos; demais arquivos protegidos verificados no guard. Os cinco casos estáticos públicos já reproduzidos na baseline na entrega anterior não foram alterados nem reexecutados, pois seus insumos permanecem protegidos e iguais. Nenhuma mudança de backend ou dados reais.
- Contrato e baseline da DEC521 não foram alterados nem recapturados. Estado antes desta continuação, inclusive controles, fontes e relatórios anteriores, preservado em before/ e pre-refinement.json. npm run guard:all no fechamento com resultado em closure.json/guard-all.log. Sem staging, commit ou push. Atalho https://padaria.local:5173/?v=521-horizontal serve o componente corrigido por HTTPS validado.

Decisões preservadas: DEC-CATALOGO-521, DEC-CATALOGO-520, DEC-CATALOGO-503, DEC-CATALOGO-455, DEC-CATALOGO-488.
