# DEC-CATALOGO-437 — Atendimentos locais para o teste humano da troca

## Fonte humana aprovada — 22/10/2026

“Vamos testar no mobile, passo a passo, a troca de Coca por Fanta pelo próprio garçom, com Concluir e entregar, conferindo os valores e o histórico, dia e noite. crie um atendimento para que eu possa ver essas etapas e realizar como teste no mobile, conforme seu visualize”.

Base funcional e visual: DEC-CATALOGO-436. Esta autorização acrescenta a preparação de atendimentos de teste no ERP local; a regra anterior de não operar pedidos reais de terceiros continua válida. A troca final será executada pelo usuário no próprio celular.

## Delimitação executável

1. Preparar dois atendimentos novos, claramente identificados como `Teste troca · Dia` e `Teste troca · Noite`, para repetir o mesmo cenário sem desfazer uma troca já concluída. Mesas de teste Salão 12 e 13, somente se livres e sem agrupamento. Ativar apenas essas mesas quando necessário, conservando configurações preexistentes.
2. Usar os produtos e preços oficiais atuais: Alvorada Burguer, Coca-Cola de 600 ml e Fanta de 600 ml. Fonte verificável: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa437/inspection.json`, leitura local anterior à preparação. Em 22/10/2026: R$ 24,00, R$ 9,00 e R$ 8,00; total inicial R$ 33,00 e esperado após a troca R$ 32,00. Não alterar o catálogo para reproduzir os preços ilustrativos do visualize.
3. A preparação técnica pode simular o preparo/conferência/serviço iniciais exclusivamente nos atendimentos novos de teste, identificando a simulação no pedido e no histórico. Manter comanda aberta e sem pagamento, venda, caixa, financeiro, estoque, encomenda ou comunicação externa. Não executar a troca, criar pendência de correção nem registrar Concluir e entregar antecipadamente.
4. Executar por função interna administrativa limitada ao lote DEC437 no backend local já existente. Reutilizar resolução/montagem/cálculos canônicos. Associar a preparação técnica à proprietária Ruth, operador 001 já cadastrado, com identificação explícita de simulação; não fabricar autenticação, sessão, PIN, funcionário, presença ou permissão. Qualquer operador que acessar o teste permanece sujeito às permissões normais.
5. Prévia somente leitura, revisão por fingerprint, gravação atômica e idempotente. Uma repetição da preparação apenas localiza os testes originais e nunca desfaz o que o usuário já realizou. Recusar mesas ocupadas, alteração concorrente, produto inelegível ou mudança de preço entre revisão e gravação.
6. Conservar todos os registros anteriores. Registrar IDs/números e validar o lote, preços e ausência de efeitos financeiros. Fonte visual preservada da DEC436. Não modificar UI, login, temas, schema, componentes protegidos ou arquivos gerados. Publicar somente o novo módulo interno local com codegen desabilitado; sem commit, staging ou push.
7. Entregar primeiro o caminho para abrir o atendimento Dia no ERP verdadeiro. Prosseguir com a troca/valores/histórico e depois Noite a partir das ações do usuário, sem confundir a demonstração isolada com atendimentos persistidos.

Contrato: `.codex/current-task.yaml`, tarefa `atendimento-teste-mobile-troca-437`. Linha de base e evidências externas: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa437`. Validação final: `437-validacao.md`. Executar testes pertinentes, tipos/lint/formatação e `npm run guard:all`.
