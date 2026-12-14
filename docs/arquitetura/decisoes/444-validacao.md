# Validação DEC-CATALOGO-444 — Atendimento direto

## Decisões e escopo

- DEC-CATALOGO-444: aprovação humana e sequência em `DEC-CATALOGO-444-fonte.md`.
- DEC436: tarefas por item, executor elegível, mídias e histórico preservados.
- DEC443: fechamento sem consumo e proteção das demais contas preservados.
- DEC442/440: navegação e componentes canônicos de Mesas, dia/noite.
- Aplicação somente ao presencial Balcão/Mesas; autenticação, unidade e atribuição de posto permanecem. Delivery conserva suas regras.

## Resultado

1. Alterações ordinárias de observação/composição, troca, quantidade, remoção e cancelamento operacional seguem diretamente, sem aprovador intermediário, antes de pagamento. Motivo de cancelamento com consumo continua obrigatório.
2. Preços de novas configurações/adições são resolvidos pelo servidor. Linhas preservadas conservam o preço factual registrado. Preço manual e alterações com recebimento, venda ou outros fatos financeiros mantêm o fluxo financeiro existente.
3. Observação/receita alterada durante preparo mantém a execução do mesmo item e atualiza sua revisão; itens não alterados não são reiniciados. Edição que invalidaria uma correção ainda pendente é recusada, sem apagar a pendência.
4. Correções presenciais, inclusive tarefas antigas pendentes, não exigem autorização só por existir preparo. Fatos antigos de autorização permanecem gravados. Após execução, a apresentação é A entregar, com Concluir e entregar para o responsável elegível.
5. Entrega parcial registra exclusivamente os itens exibidos, prontos ou de atendimento com executor habilitado. Bebidas podem ser entregues enquanto o lanche prepara. A leitura considera todas as rodadas ativas. Só a entrega de todos os itens marca o pedido inteiro como servido.
6. Revisão, idempotência e prevenção de envio repetido permanecem. Não há recebimento financeiro implícito na entrega.
7. Histórico compartilhado mostra ação curta, colaborador, horário, tela e variação de valores quando houver. Preparo é associado ao item somente após validar pedido e unidade. Registros antigos inválidos não quebram a leitura nem expõem dados de outra conta. Auditoria técnica e histórico financeiro existentes são preservados.
8. Confirmação de atendimento já entregue não reaparece no Caixa. Solicitar fechamento, receber, conferir e liberar a conta continuam nas ações próprias existentes. Liberação não encerra outras contas.

## Verificações

Suítes executadas com Vitest, um worker:

| Arquivo                                               | Testes aprovados |
| ----------------------------------------------------- | ---------------: |
| convex/operations/changes.test.ts                     |               75 |
| convex/operations/operationalOrderPolicy.test.ts      |                6 |
| convex/operations/correctionTasks.test.ts             |               18 |
| convex/operations/conferenceSimplified.test.ts        |               21 |
| convex/administration/conferenceNotifications.test.ts |               12 |
| convex/venda/presencial.test.ts                       |               22 |
| src/pages/operations/OrderChanges.test.tsx            |               51 |
| src/pages/operations/OrderPaymentDetails.test.tsx     |               11 |
| src/pages/presencial/page.test.tsx                    |               37 |

O teste integrado usa mutações reais em banco isolado: sem alface durante produção, Coca por Fanta, dois leites, entrega parcial, preparo/entrega posterior do lanche, fechamento, recebimento/conferência pelo Caixa e saída pelo atendente. Verifica total 28 → 31, itens preparados sem reinício indevido, revisão concorrente, repetição idempotente, bloqueio após pagamento e classificação financeira de preço manual. Não atua em dados operacionais reais.

TypeScript: `tsc -b`. ESLint e Prettier limitados aos arquivos alterados. Comando obrigatório de fechamento: `npm run guard:all`. Evidências externas e resultados finais em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa444/`.

## Preview e conferência visual

`/.codex/qa/444-mobile.html` apresenta dia e noite. `?frame=day` e `?frame=night` abrem um único tema para celular. Nove etapas numeradas, com ator/tela/instrução e Histórico. Etapa inicial usa botão de cenário de teste; não simula a tela inteira de criação do PDV.

Foram percorridas as nove etapas nos dois temas usando os componentes reais de edição, seleção de produto, preparo, entrega, pagamento e histórico. O transporte de dados é local e bloqueia escritas reais. Valores e pessoas são demonstrativos: X-salada 15, Coca 9, Fanta 8, leite 4; total inicial 28 e final 31. Os valores de operações reais vêm do cadastro. O preview não substitui a validação integrada do servidor.

Em 320 px, ambos os corpos dos iframes mediram 318 px de largura e de scroll, sem rolagem lateral. Capturas: `preview-inicial-dia-noite.png`, `historico-dia-noite.png` e `troca-valores-dia.png`. A aba de preview existente foi atualizada e deixada na etapa 01. Pedidos reais #000007/#000008 não foram alterados.

## Integridade do escopo

Linha de base original em `qa444/before.json`, capturada antes das alterações funcionais. Duas ampliações de contrato, para correção legada/histórico compartilhado e apresentação do pagamento, ocorreram antes da edição dos novos arquivos permitidos; cada fase anterior teve guard completo e prova de escopo aprovados. Contratos, baselines e provas intermediários preservados externamente.

A prova final compara o estado com a linha de base original, além dos guards do contrato corrente. Nenhum arquivo protegido ou fora do contrato pode ter mudança desta tarefa. Sem staging, commit, push, migração ou operações reais sobre pedidos.
