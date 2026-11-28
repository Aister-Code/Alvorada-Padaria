# DEC-CATALOGO-465 — validação

Decisões usadas: DEC-CATALOGO-465, DEC-CATALOGO-463, DEC-CATALOGO-341, DEC-CATALOGO-454, DEC-CATALOGO-261. Fonte: [DEC-CATALOGO-465-fonte.md](DEC-CATALOGO-465-fonte.md); [proposta aprovada](465-proposta-aprovada.html); [captura anterior](465-antes.jpg).

## Resultado

A barra canônica mantém a quantidade compacta à esquerda, com 44 px de altura e fonte original de 22 px proporcional à leitura; os alvos de menos/mais seguem com 44 px. O fundo da quantidade acompanha o próprio controle. A ação usa o restante da faixa, com rótulo de 15 px proporcional, moeda canônica inteira e altura regular de cerca de 68 px. A Ajuda integrada mantém ícone e texto visível, agora em coluna com 54 px de largura ou 44 px na faixa menor. As cores de cada ficha foram preservadas.

A alteração foi feita nos componentes compartilhados CatalogActionBar, CatalogFooterHelp, CatalogItemQuantity, PizzaBuilder e ProductSheet. Cobre pizza simples e dois sabores, produto, bebida, peso e edição no catálogo, PDV, mesas, encomendas e solicitações de alteração/troca que reutilizam as fichas. Sacola/checkout e montagem foram conferidos; regras comerciais, valores, opções e gravações não foram alterados.

## Verificação visual

17 cenários com componentes reais no navegador, usando registros locais e callbacks em memória: 320/360/390 px e desktop, claro/escuro, leitura normal/ampliada, inclusão, edição, solicitações e área útil reduzida de 360 × 440 px. Todos mantiveram moeda em uma linha, conteúdo dentro da tela, Ajuda independente e toque mínimo de 44 px. A observação e a atualização de quantidade foram conferidas com área reduzida. A quantidade não esticou em nenhum cenário.

O caso extremo de quantidade 1000 e R$ 9000,00 em 320 px utiliza o fallback compartilhado em duas faixas para preservar valor e toque. Os demais cenários com quantidade permaneceram na mesma faixa. Esse fallback conserva o comportamento acessível aprovado, sem uma variante local.

- 01-pizza-double-320: 320 × 740 px; R$ 50,00; cabe na tela; mesma faixa.
- 02-pizza-single-320: 320 × 740 px; R$ 50,00; cabe na tela; mesma faixa.
- 03-product-320: 320 × 740 px; R$ 18,00; cabe na tela; mesma faixa.
- 04-drink-320: 320 × 740 px; R$ 12,00; cabe na tela; mesma faixa.
- 05-weight-320: 320 × 740 px; R$ 0,25; cabe na tela; mesma faixa.
- 06-edit-double-320: 320 × 740 px; R$ 100,00; cabe na tela; mesma faixa.
- 07-edit-single-360: 360 × 740 px; R$ 100,00; cabe na tela; mesma faixa.
- 08-edit-product-390: 390 × 740 px; R$ 18,00; cabe na tela; mesma faixa.
- 09-request-double-320: 320 × 740 px; R$ 1250,00; cabe na tela; mesma faixa.
- 10-request-product-extreme: 320 × 740 px; R$ 9000,00; cabe na tela; fallback extremo ou sem quantidade.
- 11-double-360: 360 × 740 px; R$ 50,00; cabe na tela; mesma faixa.
- 12-double-390: 390 × 740 px; R$ 100,00; cabe na tela; mesma faixa.
- 13-checkout-320: 320 × 740 px; ação sem valor; cabe na tela; mesma faixa.
- 14-desktop: 1280 × 740 px; R$ 50,00; cabe na tela; mesma faixa.
- 15-request-single-320: 320 × 740 px; R$ 1250,00; cabe na tela; mesma faixa.
- 16-before-keyboard: 360 × 740 px; R$ 50,00; cabe na tela; mesma faixa.
- 17-keyboard-reduced: 360 × 440 px; R$ 100,00; cabe na tela; mesma faixa.

## Verificação automatizada

- 111 de 114 testes aprovados em 11 arquivos. Os três testes que falharam pertencem a catalogHelp.test.tsx e não encontram o botão “Ver sacola: 1 item” após incluir pizza simples. A comparação isolada com os cinco componentes originais capturados antes da tarefa reproduziu os mesmos três testes e a mesma falha. As cópias originais foram verificadas por SHA-256 contra a captura da linha de base. A tarefa não alterou esse teste protegido nem o fluxo da sacola.
- TypeScript aprovado: tsc --noEmit -p tsconfig.app.json.
- ESLint aprovado nos cinco componentes e no teste atualizado, sem avisos.
- npm run guard:all aprovado: contrato, decisões ativas, copy, escopo, arquivos protegidos, staging vazio, fonte do catálogo e controles canônicos.

Relatórios, matrizes, medidas e comparação: [465-auditoria.json](465-auditoria.json). Evidências detalhadas em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa465.

## Entrega

[Prévia mobile](http://127.0.0.1:5196/.codex/qa/465-mobile.html?demo=double&width=360&theme=day&scale=large) com seletores para cada ficha, largura, tema, leitura e quantidade. Captura real: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa465/resultado-mobile.png. O preview usa somente loopback; nenhuma configuração de DNS/certificados foi alterada. Linha de base preservada com 2073 entradas preexistentes. Sem staging, commit ou push.
