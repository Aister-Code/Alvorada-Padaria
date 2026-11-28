# DEC521 — elegíveis

1. Adicionar itens por OrderChanges: Balcão/PDV, Mesas, Delivery/Atendimento/Cardápio e Encomendas, tanto atalho quanto edição coletiva.
2. EncomendaForm: Adicionar produto.
3. OrderItemExchange: escolha do novo item com produtos elegíveis restritos.

Implementação apenas no seletor comum OperationalProductPicker; os chamadores não precisam de variante ou edição local. A busca operacional linear OperationalSaleEntry e todo o catálogo público permanecem protegidos. A localização do arquivo operacional dentro de pages/catalog não autoriza alterar a página pública nem seus componentes.

Sem inclusão de dados, novas opções, novos preços, mudança de busca aproximada, regra comercial, estado, autorização ou backend.

## Continuação aprovada — rolagem horizontal

A combinação de faixa horizontal e expansão em duas linhas aplica-se aos mesmos três acessos listados acima, exclusivamente pelo seletor comum. Nenhum novo arquivo ou controle público foi liberado. Contrato e baseline permanecem iguais; o estado anterior à iteração está em qa-categorias-horizontais-521/pre-refinement.json na pasta externa de visualizações desta conversa.
