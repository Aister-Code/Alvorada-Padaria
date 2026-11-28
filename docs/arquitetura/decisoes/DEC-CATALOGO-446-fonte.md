# DEC-CATALOGO-446 — Busca inteira e lançamento abaixo no PDV e Mesas

## Fonte humana aprovada

O usuário propôs: “apenas abrisse a quantidade e adicionar abaixo do campo de digitação a partir do momento em que houvesse a digitação da primeira letra ou número do item na lista”, com separação dos itens já adicionados, total e finalização abaixo.

A proposta apresentada foi: busca em largura total; Quantidade e Adicionar aparecem abaixo ao digitar; o botão só fica disponível após selecionar o produto; filete suave separa o cupom; total e finalização abaixo; sucesso limpa a busca e recolhe os controles. Visualização verificável: `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/pdv-lancamento-na-mesma-tela.html`, copiada integralmente em [446-proposta-aprovada.html](446-proposta-aprovada.html).

Aprovação explícita nesta conversa: “Aprovado, registre a decisão e implemente no PDV e nas mesas a busca inteira, com quantidade e Adicionar abaixo ao digitar, cupom separado e total e finalização abaixo, dia e noite. Atualize o preview mobile para testarmos.”

## Escopo e precedência

1. Esta decisão substitui somente a composição busca + quantidade à direita + ✓ Lançar da DEC445. O novo CTA é **Adicionar**, abaixo da busca, ao lado da quantidade digitável. A DEC445 continua ativa para quantidades, configurações, edição/retirada pela linha, histórico, preços oficiais, concorrência e falhas.
2. Buscar por nome ou códigos internos já existentes. Busca vazia não mostra sugestões, quantidade ou Adicionar. A primeira letra/número revela resultados e a faixa; incluir requer seleção explícita e quantidade válida. Produto selecionado aparece pelo nome na busca, sem repetir o nome em outra linha.
3. Após escolher, destacar 01 para digitar; incluir uma vez em Adicionar/Enter. Sucesso limpa a busca, recolhe a faixa e retorna o foco à busca. Falha preserva seleção, quantidade e configurações. Configuradores canônicos continuam válidos para produtos com opções/pizza; não alterar seus controles nem o catálogo público.
4. Reutilizar os componentes compartilhados de lançamento e cupom. Cupom no PDV e Itens da mesa na comanda separados do lançamento por filete neutro suave; total oficial e ações existentes abaixo. Enquanto houver seleção pendente, não confirmar/enviar o pedido omitindo o item ainda não adicionado.
5. A visualização é referência de organização, não autorização para substituir fluxos financeiros. Preservar **Confirmar pedido**, revisão e envio do PDV; envio de rodada, solicitação de fechamento e recebimento das Mesas. Não implementar o recebimento demonstrativo do protótipo, criar senha/aprovação operacional ou alterar outras contas.
6. Dia/noite, escala de leitura e teclado nativo; não implementar um teclado numérico próprio do protótipo. Preservar validação de kg, preço no servidor, histórico e fechamento sem consumo das DEC440/443/444/445.
7. Preview mobile isolado com telas reais e dados demonstrativos. Não operar atendimentos reais. Linha de base original externa em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa446-implementation/before.json`; contrato e baseline oficial antes das edições funcionais. Executar `npm run guard:all`; sem staging, commit ou push.
