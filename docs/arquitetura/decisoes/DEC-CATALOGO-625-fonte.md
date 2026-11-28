# DEC-CATALOGO-625 — Prontos no padrão aprovado de Em preparo

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-625, atualizar o contrato e implementar Prontos conforme o Visualize, com A conferir na linha do atendente e entregador único no seletor com motinha. Valide e atualize o mobile pra conferir no Redmi.”

## Fontes verificáveis

- Visualize aprovado: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-prontos-identificacao-e-entregador.html; SHA-256 742A6143E88DAEEF504CB388D9454251B1360A93D7E405C15D7EEAA4C852BEDD.
- No template aprovado, pr-attendant-row reúne o atendente e data-state, antes do endereço. pa-items-head reúne título, contador e pr-courier-select com motorbike. Não há repetição do atendente como conferente nem resumo extra do entregador.
- DEC-CATALOGO-623 e DEC-CATALOGO-624, para os componentes e o padrão vigente de Em preparo: identificação, três fundos, borda de 3 px, margens, contato único, timer ao lado do horário, valores separados e pagamentos.
- src/pages/operations/PaperPreparationChecklist.tsx, src/pages/operations/CourierAssignment.tsx e src/pages/operations/DispatchPanel.tsx, para as regras vigentes de conferência, autoria, escala, escolha do entregador, liberação, troco e maquineta.

## Escopo aprovado

- Aplicar à etapa Prontos no mobile do Delivery o padrão compartilhado de Em preparo, nas fichas recolhida e expandida.
- Posicionar A conferir, Aguardando entregador ou Aguardando saída na linha do atendente, de acordo com os fatos reais.
- Na expandida, apresentar um único seletor de entregador com motinha junto a Itens do pedido e contador, sem repetir atendente ou entregador em outras partes da ficha.
- Preservar permissões, autoria da conferência, ações necessárias para assumir a conferência, horários reais, pagamentos e bloqueios de troco/maquineta. Não criar confirmações automáticas nem alterar o backend.
- Mostrar somente o contador, sem cabeçalhos ou mensagens redundantes de conferência concluída. Manter os detalhes dos itens antes dos totais.
- Validar regressões, TypeScript, guard:all e o layout em larguras mobile; disponibilizar a atualização na prévia HTTPS usada no Redmi.
