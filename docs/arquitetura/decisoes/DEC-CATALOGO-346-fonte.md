# DEC-CATALOGO-346 — Acoes de pedido somente no pedido

Status: approved_later. Aprovacao: 13/10/2026.

## Instrucao direta verificavel

O usuario pediu nesta conversa: "remover o adicionar produto e a solicitacao de cancelamento do card do produto, pois eles jah estao no card do pedido. compreendeu?".

Essa instrucao aprova a remocao dos dois atalhos duplicados na ficha de edicao de PRODUTO, sem remover sua disponibilidade no card de PEDIDO. Autoriza contrato, linha de base e validacao para esta correcao restrita. Nao aprova novos layouts, dados, regras, permissoes ou publicacao.

## Escopo e fonte

- src/pages/operations/OrderChanges.tsx:627-638 injeta headerActions={editorActions} com cancelamento e actions contendo Adicionar produto no unico OrderConfiguredItemEditor. Remover apenas esses dois props.
- src/pages/catalog/_components/OrderConfiguredItemEditor.tsx:309-340 encaminha headerActions/actions aos editores canonicos ProductSheet e PizzaBuilder. Um callsite cobre produto comum, opcoes/unidade/kg, pizza simples e duas metades, nos modos dia/noite e mobile/desktop.
- src/pages/operations/OrderActionsMenu.tsx:195-205 mantem Solicitar cancelamento no card do pedido; 236-265 mantem adicionar/editar na linha Pedido via OrderSectionActions.
- src/pages/operations/OrderChanges.tsx:415/466 mantem acoes do editor de PEDIDO; 664-690 preserva Adicionar produto por initialAction=add. Nao remover a tela de inclusao nem o fluxo de solicitacao/autorizacao de cancelamento.
- DEC344 conserva ferramentas + e lapis no Pedido e menu de cancelamento; DEC343 conserva autorizacoes posteriores; DEC341 conserva ficha canonica cabecalho quantidade salvar Ajuda e foco; DEC345 conserva seletor de produtos.

Esta decisao posterior substitui somente a injecao de atalhos de inclusao/cancelamento dentro da ficha de produto. Nao alterar os componentes publicos ou as regras de negocio. Preservar salvar configuracao, voltar, quantidade, escolhas, feedback, historico, motivos de cancelamento e autorizacoes existentes.

Validar ausencia dos dois atalhos na ficha, salvamento/fechamento e preservacao de inclusao/cancelamento no pedido. Executar testes pertinentes, tipos, lint/format e npm run guard:all. Sem staging, commit, push, operacoes reais ou alteracao de banco.
