# DEC-CATALOGO-429 — Título Pedidos de 22 px e Lista antes de Grade

Status: approved_later. Data: 22/10/2026.

## Fonte humana verificável

Pedido aprovado nesta conversa: “Aprovado, registre a decisão e implemente o título Pedidos com 22 px, em negrito e na cor atual, dia e noite, respeitando a escala de leitura. Atualize o preview mobile. obs coloque lista antes da grade, nos icones, pra manter coerencia, correto?”

Referência local: a seção “Título: proposta ainda sem implementação” da DEC-CATALOGO-428-fonte.md registra a proposta de 22 px, negrito, cor atual e escala de leitura. Esta aprovação autoriza agora essa alteração específica; o comportamento de entrada e expansão da DEC428 continua válido.

## Implementação autorizada

- Título principal Pedidos com base de 22 px, multiplicada por --catalog-text-scale, mantendo o negrito existente e a cor herdada em cada tema. Reutilizar a família canônica CatalogChoicePrimitives para a classe do título de página, sem mudar outros títulos nem os tokens gerais de leitura.
- Colocar Lista e seu ícone antes de Grade e seu ícone no OrderQueueViewControl canônico, inclusive nos consumidores equivalentes. Preservar rótulos, alvos de toque, seleção, callbacks e persistência de cada consumidor.
- Preservar a entrada do painel sempre em Lista e com setores recolhidos, a expansão manual, as conversas e os contornos aprovados nas DEC428/427.
- Atualizar o preview mobile e verificar dia/noite e as escalas existentes: pequena 0,94; normal 1; grande 1,08, conforme interfaceScaleFactors de operatorAppearance.tsx.
- Sem alterações em login, dados, permissões, autenticação, fluxos dos pedidos ou backend. A fixture visual usa os componentes reais e dados ilustrativos locais, sem sessão nem escrita.

## Validação e escopo

Contrato .codex/current-task.yaml e baseline registrados antes das alterações funcionais. Validar a ordem do seletor controlado e persistente, executar os testes existentes do painel e das filas, lint, build e npm run guard:all. Comparar o diff com a linha de base da tarefa, preservando alterações anteriores e arquivos protegidos. Não fazer staging, commit ou push.
