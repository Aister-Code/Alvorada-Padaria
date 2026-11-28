# DEC-CATALOGO-412 — Próxima ação na ordem de leitura do cartão

Status: approved_later. Data: 20/10/2026.

## Fonte humana

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e implemente essa ordem na entrega, com Pedido primeiro e Conferido e recebido logo abaixo, priorizando a próxima ação em cada setor, nos componentes canônicos, dia e noite.”

A proposta aprovada ordena o conteúdo expandido da entrega assim: Pedido (itens, quantidades e observações); Conferido e recebido logo após os itens; endereço e dados da entrega; entregador, problema e solução; histórico. Nos demais setores, priorizar os dados necessários à próxima ação: itens e observações no preparo/conferência, valores e pagamento no financeiro. Não antecipar consultas privadas nem abrir automaticamente as subseções.

## Implementação autorizada

Reorganizar o fluxo do OrderSummaryCard operacional compartilhado. Posicionar o conteúdo de Pedido antes da ação principal e os dados de apoio depois dela. FinanceQueue e RefundsPanel utilizam a prioridade de pagamento no mesmo componente canônico. OperationalOrderFacts permite pagamento antes do contato nessa prioridade, sem alterar sua apresentação padrão nos demais contextos.

Conservar uma única instância da ação principal ao expandir/recolher para preservar operações em andamento, confirmação e feedback. Manter os controles, permissões, validações, consultas sob demanda, etapa atual, rascunhos e salvamento de DEC409/410. Reutilizar os mesmos tokens dia/noite; não introduzir linhas, bordas ou variantes locais. A decisão muda a sequência de leitura, sem alterar as transições do pedido ou o fluxo de mídia.

## Referências locais verificáveis

- OrderSummaryCard.tsx: composição operacional atualmente apresenta OperationalOrderFacts antes de orderItems e a ação no fim do cartão.
- DispatchPanel.tsx: DispatchRows fornece Pedido, ação de recebimento, Entrega, CourierOrderSection e Histórico ao cartão canônico.
- OrderTracking.tsx e OrderConferenceBoard.tsx: fornecem itens e ação do preparo/conferência ao mesmo cartão.
- FinanceQueue.tsx e RefundsPanel.tsx: fornecem os fatos e controles financeiros que devem preceder o apoio do pedido.
- DEC-CATALOGO-409-fonte.md e DEC-CATALOGO-410-fonte.md: continuidade do salvamento, controles tonais e ações já aprovadas.

Contrato: .codex/current-task.yaml. Evidência da linha de base e revisão isolada: %LOCALAPPDATA%/AlvoradaERP/qa412. Validações finais em 412-validacao.md. Sem staging, commit, push ou alterações de dados reais.
