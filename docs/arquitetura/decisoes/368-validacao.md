# DEC-CATALOGO-368 — Validação

Decisão usada: DEC-CATALOGO-368, fonte em DEC-CATALOGO-368-fonte.md. Mantidas as decisões anteriores declaradas em `.codex/current-task.yaml`; a nova decisão substitui somente o desenho de cancelamento do ponto 6 de DEC-CATALOGO-367.

## Cinco pontos entregues

1. O aviso de conferência usa Definir conferente, Conferência atribuída ou Impedimento na conferência, conforme o texto factual já autorizado. Estados desconhecidos preservam a mensagem original.
2. O conteúdo conhecido passa a Pedido #000004 · Entrega, orientação objetiva e Encaminhado por Ruth. Número, modalidade, responsável designado e impedimentos não são perdidos; a modalidade não se repete no remetente.
3. Ver conferência recebe o Button primário canônico; Ciente continua secundário. Posições e callbacks não mudaram. Abrir não registra ciência, designa, assume ou resolve; Ciente continua gravando somente o recebimento do aviso.
4. Aprovação pendente, Resposta recebida e rótulos por tipo substituem Novo assunto. Várias chegadas usam Pendências para sua atenção com contagem e ações individuais. Botões descrevem o registro a abrir. Cancelamentos e devoluções continuam fora deste aviso de ciência, nos componentes permanentes existentes.
5. CircleX substitui comprovante com X no card, lixeira de cancelamento no menu de ações e Ban no aviso permanente. O acompanhamento que já usa o alias XCircle permanece alinhado. Ban de bloqueio no WhatsApp e lixeira de exclusão de item foram preservados. Cancelar pedido/Solicitar cancelamento e seus fluxos autorizados continuam existentes.

## Validação

- 147 testes aprovados em cinco arquivos: AdministrativeArrivalNotice (30), OrderCancellationNotice (36), OrderActionsMenu (33), navegação do aplicativo (27) e AdministrativeInbox (21). Cobrem conteúdo factual, ações, ciência, persistência, permissões, sessões, unidades, falhas de leitura e preservação de rascunhos/foco.
- A primeira execução aprovou 114 testes; o worker do último arquivo não iniciou por timeout. A execução isolada de OrderActionsMenu aprovou todos os seus 33 testes. Nenhuma asserção foi removida para contornar falha.
- Tipagem, ESLint, formatação e build de produção aprovados.
- 22 cenários visuais isolados em 320/390/736/1280, dia/noite, fonte G, conferente pendente/atribuído/impedimento, aprovação, resposta, agrupamento e cancelamentos. Sem erro de execução ou transbordamento horizontal; controles conferidos com altura mínima de 44 px. Screenshots conferidos visualmente.
- HTTP do preview local e dos três módulos alterados retorna 200. Atualização de frontend servida pelo preview existente; nenhuma publicação do backend foi necessária.
- Auditoria de escopo aprovada: somente arquivos permitidos, nenhum protegido alterado, staging vazio, branch e HEAD preservados. Resultado da verificação obrigatória `npm run guard:all` registrado em qa368/guard-status.json e guard.log.

Evidências locais: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa368`. A QA usa componentes reais em fixture isolada com transporte fictício; não houve navegação automatizada no ERP nem operação sobre pedidos/mensagens reais.

Backend, contratos, schema, usuários, PINs, permissões, índices e ambiente ficaram protegidos. Cópias/hash de fonte anteriores em before-source/source-before.json e linha de base capturada antes das edições. Sem staging, commit ou push.
