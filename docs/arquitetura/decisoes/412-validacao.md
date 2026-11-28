# DEC-CATALOGO-412 — Validação da ordem operacional

Data: 20/10/2026. Decisões: DEC-CATALOGO-412; continuidade de DEC-CATALOGO-409 e DEC-CATALOGO-410.

## Resultado funcional

OrderSummaryCard operacional apresenta Pedido antes da ação principal, seguido dos fatos de apoio e das seções fornecidas por cada setor. Na entrega: Pedido → Conferido e recebido (quando elegível) → contato/pagamento → Entrega → Entregador (problema/solução) → Histórico do pedido. Preparo, conferência e correções reutilizam essa composição sem markup paralelo. FinanceQueue e RefundsPanel priorizam pagamento no mesmo cartão, conservando os itens e histórico como apoio.

A ação principal permanece montada uma única vez na expansão/recolhimento. Mantidos: condições das ações, permissões, consultas sob demanda, seletores de itens/pagamento, etapa e salvamento, rascunhos e contextos/portais canônicos. Mesmos tokens em dia/noite, sem linhas ou bordas adicionais. Os cartões públicos conservam sua composição.

## Verificações

- ESLint dos oito arquivos TypeScript alterados: aprovado.
- Revisão no navegador dos componentes reais, com dados fictícios, em colunas de 360 px, entrega e financeiro nos temas dia/noite: Pedido e itens acima de Conferido e recebido; pagamento prioritário no financeiro. Nenhuma gravação de pedido real. Prévia e aba temporárias encerradas após a revisão.
- Build (`npm run build`): aprovado, incluindo TypeScript. Avisos de anotação de dependência e tamanho do bundle não impediram a compilação.
- Prettier nos arquivos de implementação/teste e documentos da decisão: aprovado.
- `npm run guard:all`: aprovado (baseline, decisões, copy, escopo, protegidos, staging, fonte do catálogo e primitivos).
- Preview mobile `https://padaria.local:5173/`: HTTP 200, com verificação normal do certificado.
- Testes de componente e integração: **252 aprovados, zero falhas**, nas oito suítes selecionadas. Primeira execução com 246/252 aprovados; quatro verificações novas confundiam os nomes Entrega/Entregador e duas verificações antigas exigiam bordas já ausentes em InlineOrderSection. Corrigidos o seletor e as expectativas do teste, preservando o componente canônico e os valores/controles. Reexecução completa das duas suítes alteradas: 101 aprovados; as outras seis permaneceram aprovadas. Consolidação por arquivo em `validation-summary.json`.

Suítes selecionadas: OrderSummaryCard, OperationalOrderFacts, dispatch, finance, RefundsPanel, OrderTracking, OrderConferenceActions e ConferenceResponsibility. Os novos casos verificam ordem acessível em grade/lista e nos dois temas, unicidade do recebimento, preservação da instância/estado/feedback durante operação assíncrona e prioridade financeira; as regressões existentes cobrem fluxos e permissões.

## Evidências e escopo

Evidências externas em `%LOCALAPPDATA%/AlvoradaERP/qa412`: `before.json` (estado anterior), `previous-task.yaml`, `scope-proof.json`, `tests.json`, `tests.log`, `tests-retry.json`, `tests-retry.log`, `validation-summary.json`, `build.log`, `guard.log`, `entrega-dia-noite.png` e `financeiro-dia-noite.png`. O preview de QA usa componentes reais e dados fictícios; não equivale a teste físico no celular.

Contrato em `.codex/current-task.yaml` e baseline íntegro em `.codex/worktree-baseline.json`, capturado antes das alterações funcionais. Branch/HEAD e alterações anteriores preservados. Nenhuma alteração de backend ou dados, staging, commit ou push.
