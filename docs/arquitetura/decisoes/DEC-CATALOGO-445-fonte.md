# DEC-CATALOGO-445 — Lançamento e edição no PDV e Mesas

## Fonte humana e aprovação

O usuário aprovou: “registre a decisão e implemente no PDV e nas mesas: sem mais vendidos, quantidade digitável no lançamento e na edição, tocar na linha para editar ou retirar, dia e noite. Atualize o preview mobile para testarmos”. Acrescentou quantidade à direita do buscador e padrão 01 para leitor de código de barras.

Na sequência solicitou seleção imediata da quantidade após escolher o produto. A proposta foi selecionar produto → destacar Qtd. 01 → digitar → ✓ Lançar; após sucesso, voltar a 01 e à busca. À pergunta “No mobile, qual confirmação você prefere depois de selecionar o produto e digitar a quantidade?”, respondeu literalmente **“✓ Lançar ao lado da quantidade (recomendado)”**. Esta é a aprovação explícita do CTA de lançamento.

## Referência verificável e precedência

Proposta aprovada: [445-proposta-aprovada.html](445-proposta-aprovada.html), cópia de pdv-quantidade-e-mesas.html da visualização local de 20/10/2026. As instruções humanas posteriores prevalecem sobre a posição da quantidade no protótipo: busca → quantidade à direita → ✓ Lançar ao lado. Padrão 01; seleção e foco ao escolher o produto. Sem mais vendidos. Edição ao tocar na linha: quantidade digitável, observação com contorno suave, subtotal automático, Retirar item e Salvar. Usar os mesmos componentes e escala, dia/noite, no PDV e na comanda.

## Contrato funcional

1. Lançar confirma a inclusão uma única vez. Enter equivale à ação explícita; falha preserva produto, quantidade e opções; somente sucesso limpa a seleção e restaura 01/foco da busca.
2. Preservar escolhas de tamanho, complementos e pizza nos configuradores canônicos. Não fabricar código EAN: o catálogo atual possui códigos internos/documentais; pesquisa usa os campos existentes. Leitor que emula teclado pode preencher a pesquisa; não cadastrar mapeamento inexistente.
3. Quantidades de unidade são inteiros positivos; kg preserva precisão e validações existentes. Preços oficiais resolvidos no servidor; editar quantidade recalcula subtotal/total, sem preço manual.
4. Itens ainda não enviados podem ser alterados/retirados na edição compacta, com autenticação, unidade, revisão/versão, idempotência e histórico. Itens já enviados continuam pelo fluxo operacional da DEC444, com proteções de preparo, pendências e financeiro. Não usar edição de rascunho para contornar essas regras.
5. Preservar confirmação/encaminhamento do pedido, recebimento e controles financeiros existentes. Não transformar confirmação de preparo em recebimento fictício. Preservar fechamento enxuto sem consumo da DEC443 e outras contas da mesa. Não operar atendimentos reais nos testes.
6. Preview isolado usa componentes reais, dados demonstrativos e bloqueio de escritas reais. Registrar validações em 445-validacao.md, executar guard:all e comparar escopo com a linha de base original externa qa445-implementation/before.json. Sem staging, commit ou push.
