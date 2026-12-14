# DEC-CATALOGO-228 — Frete em toda entrega e retirada da oferta de gratuidade

Status: approved_later. Fonte: resposta local do usuário de 2026-10-04.

## Evidência verificável e regra aprovada

Pergunta apresentada ao usuário:

> A promoção atual de frete grátis em pedidos acima de R$ 60,00 continua valendo? Como ela deve funcionar nos endereços rurais com frete maior?

Resposta literal recebida:

> Cobrar o frete do endereço em todos os pedidos

A resposta elimina a gratuidade por valor do pedido: cada entrega terá o frete do endereço, inclusive pedidos acima de R$ 60,00 e endereços rurais. Retirada no balcão não é entrega. A DEC-CATALOGO-227 já confirmou padrão de R$ 3,00 e configuração por distância pelo gerente; os exemplos rurais podem chegar a R$ 5,00, sem fixar faixas, método de distância ou teto global.

## Ajuste de publicação autorizado

Evidência anterior: `src/pages/catalog/page.tsx`, configuração `catalogTopAnnouncement` e item `frete-gratis-60` de `catalogPromotionExperience`. A primeira estava habilitada; o segundo estava publicado. A oferta aparecia no cabeçalho e em Promoções do usuário.

1. Alterar `catalogTopAnnouncement.enabled` para `false`: a condição existente `shouldShowCatalogAnnouncement` impede publicar a faixa dessa oferta.
2. Alterar `published` do item `frete-gratis-60` para `false`: o filtro existente `publishedCatalogPromotions` impede publicar essa recompensa.
3. Preservar componentes, layout, mecanismo configurável, progresso de conquistas e demais promoções. As configurações históricas da oferta ficam desativadas; não criar copy ou campanha substituta sem aprovação.
4. Atualizar a expectativa do teste de contrato anterior, que exigia a mensagem de frete grátis, para verificar a retirada nos dois controles e preservar os mecanismos aprovados.
5. Registrar a resposta no plano e nas especificações das etapas 2/3. Não deixar a pergunta pendente nem presumir combinação com gratuidade.

Esta decisão substitui somente a publicação da oferta de frete grátis. As decisões anteriores de geometria, cores, comportamento do comunicado e apresentação de Promoções continuam vigentes. A cobrança real no pedido e o painel gerencial de frete serão implementados no checkpoint pertinente, com contrato próprio; não alegar que essas funcionalidades já existem.

## Escopo e preservação

Contrato: `.codex/current-task.yaml`, tarefa `checkout-access-and-freight-228`, com DEC-CATALOGO-227/228. A referência incremental anterior está em `%TEMP%/alvorada-checkout228-before.json`; a etapa documental 227 foi validada e preservada em `%TEMP%/alvorada-checkout227-proof.json`.

Permitidos: contrato, baseline ignorada, registro, fontes 227/228, plano, especificações das etapas 2/3, `src/pages/catalog/page.tsx` e seu teste de contrato. Preservar todas as fontes anteriores, MOP, schema, backend, usuários, imagens, dependências, outras alterações locais e referências Git. Não alterar os guards, executar staging, commit, push ou escrita no backend.

Validar testes existentes pertinentes ao catálogo, lint dos dois arquivos de código, build e `npm run guard:all`. Comparar hashes fora do escopo e guardar a prova em `%TEMP%/alvorada-checkout228-proof.json`.
