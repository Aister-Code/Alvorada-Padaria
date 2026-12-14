# DEC-CATALOGO-468 — pedidos vazios como rascunho

Decisões usadas: DEC-CATALOGO-468, DEC-CATALOGO-447, DEC-CATALOGO-448, DEC-CATALOGO-362, DEC-CATALOGO-434 e DEC-CATALOGO-443. [Aprovação, fonte e limites](DEC-CATALOGO-468-fonte.md).

## Resultado

A classificação compartilhada considera rascunho o pedido ativo ainda editável, aberto ou reaberto, sem item ativo com quantidade positiva na própria unidade. Não usa o valor total como substituto da existência de itens.

Rascunhos saem de Todos do Balcão, Abertos, resumos gerenciais, indicadores/avisos derivados das filas e consulta legada de abertos. O Delivery originado no PDV usa a mesma classificação. Em Mesas, afeta o pedido e seus contadores; mapa, ocupação, comanda e fechamento sem consumo permanecem próprios da mesa.

No Histórico existente de Balcão/Mesas, o card usa o componente canônico e mostra **Rascunho**. Número, cliente, detalhe, itens cancelados e eventos permanecem disponíveis. A ação existente Adicionar produto permite retomar: após incluir um item válido, o mesmo pedido volta automaticamente à fila e aos contadores. O status persistido de edição não foi migrado; a classificação é derivada e funciona também em registros antigos. Pedidos pagos, cancelados ou encaminhados não são reclassificados.

Catálogo e Encomendas já exigem itens na entrada e conservam seus contratos. Nenhuma mutation de pedido foi alterada; a comparação literal do arquivo pedidos.ts confirmou que, além do import do classificador, somente a consulta legada de abertos mudou. O limite de 50 passa a valer depois de ignorar rascunhos, sem esconder um pedido válido atrás de 51 registros vazios.

## Validação

- 110 testes pertinentes passaram, incluindo retirada real do último item, nova inclusão no mesmo pedido, histórico imutável nas consultas, item gratuito, item cancelado/de outra unidade, reabertura, autenticação, pesquisa e cursores.
- 192 testes de regressão passaram nos consumidores de Delivery, avisos, carrinho, Mesas e Encomendas.
- Quatro falhas da suíte ampla foram reproduzidas com as fontes anteriores carregadas por um overlay de testes somente de leitura: três em tracking.test.ts (regras antigas de cestinhas/snapshot) e uma em encomendas/orders.test.ts (conferência de entrega). Não foram causadas por esta alteração. Os arquivos protegidos desses testes e seus handlers não foram alterados para contornar as falhas.
- TypeScript da aplicação e ESLint dos arquivos alterados passaram. O projeto não possui convex/tsconfig.json separado; o compilador da aplicação verifica os módulos de produção importados e o backend foi compilado na ativação local.
- Cinco cenários mobile em 320/360 px, claro/escuro e leitura Normal/G: pedido vazio ausente das filas ativas e presente como Rascunho no Histórico, sem estouro horizontal. O evento original Pedido aberto continuou visível no histórico.
- Os dados da prévia foram exportados de consultas reais executadas em convex-test isolado: três pedidos com itens na fila e um vazio no Histórico, com contadores coincidentes. Não representam o contador real da loja.

O resultado final dos guards e os relatórios completos constam na [auditoria](468-auditoria.json). A linha de base de 2091 entradas foi preservada, inclusive nas ampliações de escopo verificadas por hash.

## Ativação e mobile

Funções ativadas no backend local existente em http://127.0.0.1:3210, com geração de código desativada. Schema e arquivos gerados foram preservados; nenhuma mutation de atendimento real, limpeza de dados ou migração foi executada. Sem staging, commit ou push.

- Balcão: https://padaria.local:5173/.codex/qa/468-mobile.html?frame=day&view=balcao
- Abertos: https://padaria.local:5173/.codex/qa/468-mobile.html?frame=day&view=open
- Histórico: https://padaria.local:5173/.codex/qa/468-mobile.html?frame=day&view=history

Evidências e relatórios: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-rascunhos-468`.
