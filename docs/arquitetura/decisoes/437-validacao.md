# DEC-CATALOGO-437 — Validação dos atendimentos de teste mobile

Data: 22/10/2026. Decisões: DEC-CATALOGO-437, preparação do teste humano, e DEC-CATALOGO-436, fluxo canônico da troca e entrega. Fonte: `DEC-CATALOGO-437-fonte.md`. Contrato: `.codex/current-task.yaml`, tarefa `atendimento-teste-mobile-troca-437`.

## Atendimentos preparados no ERP local

| Ambiente a conferir | Atendimento         | Pedido  | Mesa     | Total inicial | Total esperado após a troca |
| ------------------- | ------------------- | ------- | -------- | ------------- | --------------------------- |
| Dia                 | Teste troca · Dia   | #000007 | Salão 12 | R$ 33,00      | R$ 32,00                    |
| Noite               | Teste troca · Noite | #000008 | Salão 13 | R$ 33,00      | R$ 32,00                    |

Cada comanda contém um Alvorada Burguer de R$ 24,00 e uma Coca-Cola **600 ml** de R$ 9,00. A substituição prevista é pela Fanta **600 ml**, R$ 8,00, usando os produtos e preços atuais do catálogo. As comandas estão abertas e sem pagamento. O preparo, conferência e serviço iniciais foram simulados somente nesses atendimentos e identificados como `[TESTE DEC437]` no pedido e no histórico. A troca, a correção e **Concluir e entregar** permanecem para execução humana no celular.

Manifesto persistido: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa437/created.json`. Pedido Dia: `js7d5gwcdgjzqgr1f0w7pa3bc98gsmg9`. Pedido Noite: `js756jfy5stbdj11x90a0wdenx8gsd0y`.

Foram ativadas somente as mesas livres Salão 12 e 13, pois não existia configuração anterior. Nenhum atendimento anterior foi editado. A preparação interna é atômica, valida o fingerprint da prévia e conserva o lote original quando repetida; não reinicia o progresso do usuário.

## Verificações executadas

- Seis testes automatizados passaram: prévia sem gravação e preparação isolada; alteração concorrente de preço; mesa ocupada; mesa agrupada; conservação de configurações e produtos; acesso e troca pelo garçom comum nas APIs canônicas, com total de R$ 32,00 e autoria no histórico. Esta última troca ocorreu somente no banco isolado dos testes.
- TypeScript do projeto e verificação específica do novo módulo/teste passaram. ESLint e formatação dos arquivos da tarefa passaram.
- O novo módulo interno foi publicado no backend **local**, com codegen desabilitado. UI, schema, login, sessões, permissões e arquivos gerados foram preservados.
- Comparação por ID e hash de 24 tabelas antes e depois: todos os registros preexistentes permaneceram idênticos. Acrescentados somente dois pedidos, quatro itens, duas comandas, duas rodadas, a configuração das duas mesas, o recibo idempotente e os registros explícitos do preparo simulado.
- Nenhuma gravação em vendas, financeiro, pagamentos, catálogo, operadores, sessões, alterações ou tarefas de correção. Não houve troca antecipada dos atendimentos persistidos.
- `npm run guard:all`: aprovado; valida contrato, decisões, escopo, arquivos protegidos e controles canônicos. Evidências: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa437`.

## Roteiro humano, uma etapa por vez

1. Abrir o ERP verdadeiro em `https://padaria.local:5173/`, entrar em Pedidos → Mesas → Servidos e abrir **Teste troca · Dia**, pedido **#000007**, Mesa **12**. Conferir Coca-Cola 600 ml e total de R$ 33,00. A página `.codex/qa/436-mobile.html` é uma demonstração isolada, sem esses atendimentos persistidos.
2. Com o usuário nessa tela, seguir pelo menu canônico da troca: substituir a Coca-Cola pela Fanta **600 ml**, selecionar o próprio operador elegível e conferir o valor automático. Não escolher a variante Lata, cujo preço é diferente.
3. O próprio usuário realiza **Concluir e entregar**. Conferir total de R$ 32,00 e o histórico com item anterior, substituto, motivo, colaborador, data e horário.
4. Depois da validação Dia, alternar o tema e repetir com **Teste troca · Noite**, pedido **#000008**, Mesa **13**, sem desfazer o primeiro teste.

Sem commit, staging ou push.
