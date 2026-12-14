# DEC-CATALOGO-218 — Editar na saudação e divisórias mais visíveis

Status: approved_later. Fonte: conversa local de 2026-10-04.

O usuário propôs: "o editar dados fosse apenas editar, na frente do nome, com uma divisoria entre ele e o x, mantendo um espaco padrao para o nome". A proposta apresentada foi "Olá, Aister! Editar | ×", com espaço flexível reservado à saudação e controles alinhados à direita, preservando os alvos de toque para nomes longos. Aprovação: "excelente, vamos implementar entao".

No mesmo pedido, o usuário solicitou mais presença nas linhas da Ajuda e barra do cabeçalho: "mantenha tudo como esta, apenas quero mais visibilidade, um traco mais forte". Aplicar a recomendação de preservar 1 px e aumentar somente o contraste, sem modificar os grupos de botões.

## Escopo aprovado

- Reutilizar `PopoverTitle`, ampliando seu contrato com ação opcional `onEdit`. Apenas o menu identificado usa saudação, Editar, divisória vertical e X na mesma linha. Remover a linha independente Editar dados da DEC-CATALOGO-217.
- Reservar uma coluna flexível ao nome. Nomes longos podem receber reticências somente nesta saudação; preservar o texto integral para tecnologia assistiva e o título nativo. Editar possui nome acessível Editar dados e alvo confortável. O X canônico mantém seu alvo e comportamento.
- Preservar título Editar dados no formulário, campos, Salvar, Cancelar, confirmação Dados salvos, validação, descarte e persistência das DEC-CATALOGO-215/216/217.
- Centralizar classes das divisórias em `CatalogChoicePrimitives.tsx`: Ajuda branca com opacidade 45% (antes 25%/28%), barra oliva com a cor pêssego existente a 45% (antes 25%). Nova divisória Editar/X usa neutro existente a 40% no claro e branco a 35% no escuro.
- Aplicar o contraste da Ajuda em Sacola fechada e aberta, montagem/edição de produtos, pizza de um sabor, pizza de dois sabores e faixa da pizza em montagem. Preservar espessura, alturas, larguras, margens, posição, ícones, texto, cor dos botões e comportamento. A Ajuda isolada não ganha uma divisória nova.
- Não alterar divisórias de ingredientes, categorias, busca, seções de Horários ou outros avisos. Sem backend, imagens, dados reais, cadastro, preços ou camada de fundo nova.

## Evidências e validação

`src/pages/catalog/page.tsx`: `CustomerPanel`, `PopoverTitle`, `HeaderSurfaceCloseButton`, `data-header-actions-divider`, faixa da Sacola e dock aberto. `ProductSheet.tsx` e `PizzaBuilder.tsx`: wrappers de helpControl com border-l branco a 25%. Reutilizar componentes e tokens canônicos existentes.

Validar edição/cancelamento pelos testes comportamentais existentes; atualizar contratos no escopo substituído. Revisar celular estreito, desktop, nomes longos, texto ampliado e os dois temas, além dos docks de Ajuda. Executar testes, build e `npm run guard:all`. Linha de base em `%TEMP%/alvorada-dec218-before-contract.json`, componentes anteriores em `%TEMP%/dec218-before-{page,product,pizza}.tsx`. Sem staging, commit ou push.
