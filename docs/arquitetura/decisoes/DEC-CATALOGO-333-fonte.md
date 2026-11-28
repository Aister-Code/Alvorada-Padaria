# DEC-CATALOGO-333 — Pedido expansível dentro da fila

Status: approved_later. Fonte: conversa local em 10/10/2026. Após a proposta de seis itens e a prévia delivery-card-expansivel.html, o usuário respondeu literalmente: “implemente”. Essa aprovação autoriza a implementação da proposta e seu contrato obrigatório.

## Proposta aprovada

1. Sequência no topo do card com etapas concluídas laranja, atual destacada e futuras neutras; chevron revela etapas e horários reais. Ícones de acompanhamento não alteram setores. Agora/Próximo substituem frases repetidas. Preparo e separação podem ser paralelos.
2. Número, cliente, horário, modalidade, itens e total no resumo. Pedido, Entrega e Pagamento expandem separadamente dentro do card; observações e impedimentos importantes ficam visíveis.
3. Ação disponível dentro do card, conforme estado e autorização. Pedido aceito aguardando cozinha não reapresenta Aceitar. Três pontos reutilizam edição, retorno, cancelamento e histórico com confirmações existentes.
4. Um pedido selecionado por vez; demais compactos; fila e rolagem preservadas. Partes do pedido selecionado podem expandir simultaneamente. Detalhes e histórico carregados apenas quando necessários.
5. Elegíveis: Atendimento/Delivery e Todos; produção/separação (instruções e ações por item); conferência (checklist e cestinhas); expedição/entregador (volumes destino e cobrança); caixa mobile/desktop (total saldo troco divergências); balcão (identificação/retirada); mesas (mesa rodada atual total). A seleção estrutural da mesa permanece, e comandas expandem na sua fila. Rodada atual e formulários críticos permanecem abertos.
6. Mesmo padrão em dia/noite, mantendo preferência padrão dia. Reutilizar componentes canônicos e regras existentes; sem novos atalhos ou ações de backend. Público do cardápio mantém sua apresentação canônica completa.

## Evidências verificáveis

- Screenshot: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-6ca253f7-d113-4ca1-a6d9-15c1abbac383.jpg.
- Prévia aprovada: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/delivery-card-expansivel.html.
- OrderSummaryCard.tsx era button integral: composição expansível precisa container neutro e controles próprios, preservando tokens visuais.
- CatalogReceptionPanel/DispatchPanel/FinanceQueue mantêm selected e consultas lazy. Reutilizar CatalogAcceptance, BasketControl, DispatchControl, PaymentControl, OrderActionsMenu e confirmações por versão.
- OrderStepTimeline/OperationalTimelines/CustomerOrderTimeline são fontes canônicas de marcadores e fatos. Não criar timeline por ícones clicáveis nem concluir fatos desconhecidos.
- ConsultedOrder reconhece noticeToken somente após detalhe real renderizado; preservar essa condição e paginação.

Sem alteração de backend, preços, usuários, PINs, pagamentos ou pedidos reais. Sem staging, commit, push ou publicação HTTPS. Registro da linha de base antes de alterações funcionais.
