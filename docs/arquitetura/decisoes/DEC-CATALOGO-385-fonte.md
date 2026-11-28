# DEC-CATALOGO-385 — Conferir e depois encaminhar

Status: approved_later.

## Fontes humanas verificáveis

Em 19/10/2026, nesta conversa: “Aprovado, implemente Conferir pedido e depois Encaminhar à entrega, com confirmação e opção de informar problema. Remova a seção Conferência do pedido, em todos os elegíveis, dia e noite, mantendo as autorizações. obs.: verifica se ha elegiveis e me informe antes de iniciar, se nao houver pode seguir a execucao.”

O levantamento prévio encontrou Delivery, encomendas, separação/embalo, recepção interna do catálogo, Central de Pendências e os componentes de Balcão/Mesas. Pergunta humana anterior ao início: aplicar também em Balcão, Mesas e encomendas de retirada, com “Pronto para retirada” / “Pronto para servir”? Resposta: “Incluir todos, com a ação de cada destino (recomendado)”.

Screenshot: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-565f7d89-e60e-44f4-9d26-6022084dacc2.jpg.

## Decisão

1. Uma ação principal por momento. Após preparo completo, Conferir pedido abre confirmação compacta do pedido factual, itens/quantidades/adicionais/observações disponíveis na seção Pedido. Respostas Sim, conferido e Não, informar problema; fechar/cancelar não grava.
2. Sim registra conferência persistente com responsável, horário e revisão atual, sem encaminhar, designar entregador, confirmar recebimento, saída, serviço ou pagamento. Em seguida o mesmo lugar mostra Encaminhar à entrega, Pronto para retirada ou Pronto para servir conforme o destino. O segundo acionamento executa a liberação existente, preservando suas regras e efeitos posteriores.
3. Não abre o formulário canônico de impedimento com motivo obrigatório; salvar registra o problema, mantém o pedido pendente e bloqueia encaminhamento até conferência válida. Não cria edição comercial, retorno, cancelamento ou autorização automática. Correções seguem os controles atuais.
4. Retirar a seção operacional redundante Conferência do pedido e a composição duplicada no corpo dos cards elegíveis. A ação canônica fica no rodapé; detalhes e registro de autor/horário seguem acessíveis no pedido/histórico, sem cabeçalho redundante. Preservar aceite inicial do catálogo, histórico e fatos anteriores, que têm outra função.
5. Reutilizar OrderSummaryCard, DeliveryActionButton e OperationalDialog em Grade/Lista, mobile/desktop e dia/noite, com erro, ocupado, conflito e idempotência. Preservar autorizações de sessão/unidade/papel/função/responsável para ambos os comandos; não ampliar acesso.
6. Registro opcional de conferência em orderConferences para compatibilidade: pedidos já liberados/servidos/retirados seguem válidos, sem reconfirmação ou reabertura automática. A conferência nova invalida por revisão alterada ou impedimento; a divergência autorizada pelo entregador após liberação preserva o fluxo vigente da DEC382.
7. A fila continua Prontos até a liberação; a conferência intermediária deve sobreviver a recarga e a outro acesso autorizado. A liberação nova exige uma conferência atual. Não simular fato histórico nem renomear registros antigos. Não alterar PINs, usuários, autorizações, preços ou dados reais de pedidos na validação.
8. Atualização local do backend necessária para o novo fluxo, depois de testes, backup consistente e verificação de escopo, sem codegen/índices ou publicação externa. Sem staging, commit ou push.

## Evidências locais

- DEC-CATALOGO-371, 381 e 382: conferência, liberação, recebimento físico e entregador são fatos distintos; aqui se separa a conferência da liberação em duas ações, mantendo o restante.
- convex/operations/fulfillment.ts: authorize/canSeparate/isConferenceRecipient, fingerprint, versões, operações e evento release; assignPeriodCourier ocorre somente após release.
- convex/operations/serviceJourney.ts e dispatch.ts: fila/recebimento/saída dependem da liberação, não de um clique visual.
- OrderConferenceBoard/OrderConferenceSummary e seus consumidores identificados no levantamento antes de qualquer edição.
- Cópias originais e hashes em qa385/before e source-before.json no diretório de evidências desta conversa.
