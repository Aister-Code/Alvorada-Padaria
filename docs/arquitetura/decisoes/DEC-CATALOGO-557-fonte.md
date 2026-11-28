# DEC-CATALOGO-557 — Cartão de entrega e menu do pedido

O usuário aprovou o cartão do Visualize com “perfeito!! implemente”. Fonte `cartao-entrega-menu.html` nesta pasta. SHA-256 `0D873109BF39B17087631CFD5348E55BAF8814943B302F58FFEAE9DEB0952110`. Os dados demonstrativos não pertencem ao ERP.

Nos cartões de Delivery com entrega atribuída ou a caminho, priorizar destino, rota, itens, entregador e cobrança. O botão da etapa ocupa a largura disponível. A pendência para sair aparece imediatamente antes dele. Distinguir recebimento parcial e sua forma efetiva do saldo e da forma de cobrança. Preservar troco, problemas e os controles obrigatórios de conferência e recebimento.

O menu de três pontos abre Informações do pedido e mantém Valores e pagamento, Histórico do pedido e Ações do pedido recolhidos. Reusar os controles de adicionar itens, avisar cliente, alterar entregador e impressão conforme suas permissões atuais. Usar componentes canônicos e preservar estados recolhidos, fluxos históricos e ações de outros setores.

Complementa DEC-CATALOGO-556 e delimita a aplicação da hierarquia visual de DEC-CATALOGO-529 ao cartão de entrega em foco. Não cria novas permissões nem altera dados, cobrança, roteamento ou regras de saída.

O pedido sobre localização é uma avaliação separada de design. DEC-CATALOGO-270 autoriza leitura mínima pelo entregador vinculado. DEC-CATALOGO-357 e DEC-CATALOGO-358 preservam endereço histórico, cotação e autorização após saída. A ficha pode propor um registro específico de referência ou pino para a entrega atribuída, com revisão antes de aplicar ao cadastro. Essa proposta precisa de decisão própria para gravação e permissões.

Arquivos adicionais necessários no contrato atual

- `docs/arquitetura/decisoes/DEC-CATALOGO-557-fonte.md`
- `src/pages/catalog/_components/OrderSummaryCard.tsx`
- `src/pages/catalog/_components/OrderDeliveryPayment.tsx`
- `src/pages/operations/OrderActionsMenu.tsx`

Já permitidos no contrato DEC-CATALOGO-556

- `.codex/current-task.yaml`
- `.codex/worktree-baseline.json`
- `docs/arquitetura/decisoes/pizza.yaml`
- `src/pages/operations/DispatchPanel.tsx`
- `src/pages/operations/dispatch.test.tsx`

Validar permissões, presença do CTA, estado bloqueado/liberado, pagamento parcial e troco, menu, layout mobile e guards.

## Aplicação do cartão aprovado

- `DispatchPanel.tsx` aplica a apresentação ao Delivery com entregador atribuído ou a caminho. Usa o endereço registrado, os itens do pedido e os controles existentes de rota e saída. Conserva a seleção e a leitura dos outros estados.
- `OrderSummaryCard.tsx` usa a apresentação de entrega para dar a largura toda ao CTA principal. Telefone, horário, atendente, conferência concluída e resumo detalhado passam para o menu. Pendências que bloqueiam a saída e o troco a levar ficam no cartão.
- `OrderDeliveryPayment.tsx` reaproveita o detalhamento recebido e a receber. A linha “Parcial · Pix” representa um Pix efetivamente recebido e um saldo ainda aberto. Com várias formas, os valores de cada recebimento continuam acessíveis. O saldo apresenta a forma prevista de cobrança.
- `OrderActionsMenu.tsx` mantém um único menu. “Informações do pedido” abre primeiro. “Valores e pagamento”, “Histórico do pedido” e “Ações do pedido” abrem sob demanda. Adicionar itens, avisar cliente, trocar entregador e imprimir reutilizam as ações existentes e seus critérios de autorização.

## Proposta para corrigir localização

1. No menu de três pontos, incluir “Corrigir localização” em “Informações do pedido”. Se houver ocorrência de endereço não localizado, mostrar o mesmo atalho no bloco Destino, junto de Abrir rota.
2. Abrir o diálogo canônico com o endereço atual, uma nova referência e a opção de marcar um ponto. “Usar minha localização” fica disponível por toque explícito. O entregador confere o ponto e a referência antes de “Enviar correção”. Com a localização indisponível, o texto da referência permite enviar a ocorrência.
3. Vincular a sugestão ao pedido e ao entregador atribuído, com autor, horário, destino anterior e mudança proposta. Exibir “Correção enviada” e abrir o histórico a partir do mesmo menu. Reaproveitar o registro de ocorrências existente para comunicação e auditoria.
4. Distinguir uma referência para chegar ao mesmo endereço de uma troca de rua, número ou destino. A troca após a saída segue a autorização gerencial da DEC-CATALOGO-357 e a cotação vigente. Aplicar ao cadastro do cliente exige revisão explícita e fica separado da entrega atual.

A proposta preserva a limitação de acesso por sessão, unidade e vínculo de entrega. O schema do PDV aceita latitude e longitude no endereço de entrega. A consulta e o mapa operacionais atuais usam o endereço textual e a referência. A ficha ainda precisa de um fluxo que salve a sugestão e trate sua aprovação.
