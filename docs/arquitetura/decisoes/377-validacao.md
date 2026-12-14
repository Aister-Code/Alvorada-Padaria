# Validação — DEC-CATALOGO-377

Fonte e aprovação: `DEC-CATALOGO-377-fonte.md`. DEC-CATALOGO-376, 375 e todas as autorizações anteriores foram mantidas no contrato. Linha de base desta tarefa capturada antes dos ajustes funcionais em qa377/baseline-capture.json.

## Resultado

- Confirmação compartilhada com título Retornar #000002?, X à direita e espaçamento compacto optativo do OperationalDialog. Demais consumidores mantêm o espaçamento padrão. Mantidos tipografia, áreas de toque de pelo menos 44 px, rolagem, avisos persistentes e tratamento de foco/teclado/ocupado.
- Liberado aparece como Aguardando saída somente quando o modo delivery ou fulfillmentOptions.current já carregado identifica entrega. Retirada, mesa e contexto desconhecido mantêm o estado factual. Sem consulta nova ou alteração backend.
- Conferência é a primeira escolha visual, sem seleção automática quando há vários destinos; Preparo na cozinha vem depois. Payload continua usando separacao. Com destino único, seu nome aparece no corpo sem criar seletor redundante. Histórico, confirmação factual de sucesso e bloqueios permanecem intactos.
- Motivo conserva o Input canônico, superfície/contorno visíveis, dois pulsos breves decorativos e destaque estático com movimento reduzido. Mantidos motivo obrigatório, fingerprint, impedimento de duplo toque e idempotência.

## Validações

- 90 testes aprovados em OrderActionsMenu, OperationalDialog, OrderSummaryCard e acompanhamento. Incluem contexto de entrega/retirada/desconhecido em dia/noite, escolha explícita, payload real, autorização revogada, conflito e sucesso somente após salvar; regressões dos demais diálogos preservadas.
- 90 cenas visuais isoladas em larguras 320/390/1280, dia/noite, Delivery/Balcão/Mesas, Grade/Lista/recolhido/expandido e confirmação com um/vários destinos, com fonte maior. Sem overflow detectado ou erros JavaScript.
- 44 verificações de visibilidade/animação do Motivo, 36 verificações do diálogo e seis de gravação fictícia única com sucesso apenas após resposta. Movimento reduzido, reabertura, Manter sem gravação e preservação do texto digitado verificados.
- Comparação com a implementação anterior isolada, usando os mesmos estilos e escala: altura de 468,86 para 410,11 px em 320/390 px; redução de 58,75 px. Em desktop, 453,11 para 410,11 px; redução de 43 px. Mesmas medidas nos modos dia/noite. Áreas de toque e texto preservados.
- TypeScript, ESLint, Prettier e build aprovados. Fechamento obrigatório com npm run guard:all; resultado completo em qa377/guard.log e guard-status.json. Auditoria final de escopo em qa377/source-audit.json.
- Preview local e LAN 10.1.1.169:5173 respondem HTTP 200, e o módulo servido já contém o novo estado Aguardando saída. Somente a fixture isolada recebeu gravações fictícias; pedidos reais não foram alterados.

Evidências em qa377: source-before.json, ui-tests.json, visual-proof.json, destinos-390-dia-delivery.png, destinos-390-noite-delivery.png, comparacao-320-noite.png e demais capturas. Nenhuma alteração em usuários, permissões, backend ou dados reais; sem deploy, staging, commit ou push.
