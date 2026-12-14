# DEC-CATALOGO-345 — Adicionar produto com os controles do catalogo

Status: approved_later. Aprovacao: 13/10/2026.

## Fonte e aprovacao verificaveis

O usuario apresentou C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0c72da7e-b471-4213-8c1b-94763cf85d92.jpg e pediu: "a tela de adicionar produtos precisa de ajuste para ficar no padrao do nosso dna, compreendeu?". O screenshot mostra categorias sobrepostas, busca simples e entrada isolada Pizza com 2 sabores.

A proposta imediatamente anterior nesta conversa enumerou: (1) poucas categorias principais e as demais pelo chevron canonico; (2) busca com lupa, bordas e espacamento do catalogo; (3) reutilizar a entrada ja existente da pizza com dois sabores como card da lista; (4) preservar os cards comuns, fotos, precos, opcoes e CTAs. Elegiveis: Adicionar produto na edicao de pedidos, PDV e Adicionar consumo em Mesas, dia/noite, mobile/desktop. O usuario respondeu "implemente".

Esta aprovacao autoriza registrar esta decisao, contrato, linha de base, implementacao dos quatro pontos e validacao. Nao se estende a novas funcionalidades, backend, precos, dados, privilegios, deploy HTTPS, commit ou push.

## Implementacao aprovada

1. Corrigir OperationalProductPicker compartilhado. Manter Todos e poucas categorias do conjunto atual na linha primaria, com espaco entre rotulos e sem comprimi-los; acessar demais categorias por CategoryExpander e CategoryTab existentes. Preservar categorias, filtros, estado, foco, toque e leitura P/M/G. Sem nova classificacao comercial ou agendamento.
2. Reutilizar busca publica via componente canonico extraido sem mudar markup, classes ou eventos padrao do publico. No seletor interno usar a largura disponivel da mesma superficie, lupa e o campo aprovado, preservando pesquisa por produto e initialSelection. Sem outro fluxo de ajuda, novo cabecalho ou rodape.
3. Exportar e reutilizar PizzaTwoFlavorsEntryCard existente com mesmos texto, foto e Montar. Default publico intacto; contexto operacional sem fallback de preco DEV nem preco inventado. Derivar preco inicial somente de sabores vendaveis com opcao confirmada M/G correspondente; preservar configuracao real do PizzaBuilder. Preservar disabled, ocupado e onNeedsOrder, sem gravar ao consultar ou abrir.
4. Preservar ProductCard comum e tamanho, fotos, precos, variaveis, inclusão, ficha ProductSheet/PizzaBuilder, rodape Ajuda canonico, autorizacoes e alteracoes posteriores das DEC343/344. Somente apresentar a entrada dupla dentro da mesma grade de produtos. Nao alterar os consumidores apenas para esta apresentacao compartilhada; testes deles podem validar continuidade.

## Fontes locais verificadas antes da tarefa

- src/pages/catalog/_components/OperationalProductPicker.tsx:122-201: busca simples, categorias flex comprimidas, botao isolado e ProductCard reutilizado; 211-260 preserva camada e Ajuda canonicas.
- src/pages/catalog/page.tsx:2447-2550: primaria limitada, expansor, busca publica; 4536-4640: CategoryTab e CategoryExpander; 5928-6032: entrada publica PizzaTwoFlavorsEntryCard; ProductCard exportado permanece fonte do card comum.
- src/pages/catalog/_components/operationalProducts.ts:13-27 e pizzaBuilderUtils.ts:302-321: resolucao factual e fallback de preco; nao exibir outro tamanho como preco confirmado M/G.
- convex/catalog/list.ts:25-48: sellable factual. Nao alterar backend.
- src/pages/operations/OrderChanges.tsx:479/677; src/pages/venda/page.tsx:500; src/pages/presencial/TablesPanel.tsx:1190: quatro usos do mesmo seletor.
- DEC-CATALOGO-259 preserva pedido aberto, montagem canonica e selecao de preco; DEC341 preserva Ajuda e ficha; DEC343/344 preservam autorizacoes, historico e ferramentas do pedido.

Validar pesquisa, filtros expandiveis independentes, produto pendente, preco factual, bloqueios, ausencia de escrita na navegacao, configuracoes e inclusao dos consumidores, defaults publicos, tipos/build e npm run guard:all. Registar limites de verificacao visual sem presumir teste em dispositivo.
