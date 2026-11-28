# DEC-320 — Elegíveis e validação

## Implementação sequencial

1. Contrato, fontes e linha de base da tarefa.
2. Projeção pública dos marcos gravados, sem avanço por tempo.
3. Linha vertical canônica em dia e noite.
4. Acompanhamento do cliente aberto após envio e em Meus pedidos; entrega e retirada.
5. Testes funcionais, revisão visual e guard:all.

## Candidatos adicionais identificados

| Área | Fonte atual | Adaptação recomendada |
|---|---|---|
| Atendimento | OrderTracking / OrderEventsPage operator | Visão operacional mantendo autoria e histórico de alterações |
| Separação e conferência | OrderConferenceBoard | Assumir, confirmar preparo, conferir, numerar, liberar |
| Entregas | DispatchPanel | Designado, a caminho, entregue; impedimentos visíveis |
| Mesas e balcão | presencial/page e TablesPanel | Recebido, preparo, conferência, servido/retirado |
| Caixa | FinanceQueue / PaymentControl | A receber, recebido, conciliado; pagamento escolhido não significa recebido |

Essas áreas permanecem preservadas nesta tarefa, pois têm marcos próprios. Não se aplica a sequência de entrega aos processos financeiros ou aos avisos administrativos.

## Resultados

Implementação concluída. Evidências da tarefa em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa320.

- Dez testes novos passaram: marcos reais, ausência de avanço por tempo, preparação sem liberação, autorização, produtos sem cozinha, entrega, retirada, cancelamento e estados visuais. Relatório: `new-tests.json` (dez executados; os demais foram filtrados).
- As quatro suítes relacionadas tiveram 105 testes aprovados e três falhas. As mesmas três falhas foram reproduzidas com o servidor anterior à tarefa, preservado na linha de base: aceite/preparo em DEC-251, paginação filtrada em DEC-251 e contadores/histórico privado em DEC-262. As expectativas antigas não consideram a conferência obrigatória atual. Comparação: `current-tests.json` e `baseline-tests.json`. Não foram alteradas expectativas operacionais antigas fora do escopo.
- TypeScript, build de produção e lint dos oito arquivos TypeScript editados passaram. O build mantém os avisos existentes de anotação Zod e tamanho de chunk.
- Revisão visual dos componentes reais com pedido fictício em memória, em dia e noite: 390 px e 320 px com fonte AA. Sem corte horizontal; etapas futuras, estado atual e total legíveis. Imagens: `acompanhamento-day-390.png`, `acompanhamento-night-390.png`, `acompanhamento-day-320-AA.png` e `acompanhamento-night-320-AA.png`.
- `npm run guard:all` foi tentado, mas npm não está disponível no runtime. Os nove scripts que compõem esse comando foram executados diretamente por Node e passaram: linha de base, contrato, decisões, copy, arquivos permitidos, arquivos protegidos, staging, fonte do catálogo e primitivos de UI.
- Nova consulta registrada no backend local existente, com alvo explícito `http://127.0.0.1:3210`, codegen desativado e sem alteração de índices. Verificação de registro feita sem credencial válida. Nenhum pedido, pagamento ou comunicado de cliente foi criado pela validação.
- Decisões usadas: DEC-CATALOGO-320, preservando DEC-CATALOGO-317/318/319. Nenhum commit, push ou staging realizado.
