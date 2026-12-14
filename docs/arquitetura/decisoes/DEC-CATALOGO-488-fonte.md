# DEC-CATALOGO-488 — Ícone de Pedir correção

## Fonte e aprovação

Em 29/10/2026, o usuário apresentou C:/Users/aiste/AppData/Local/Temp/codex-clipboard-996a6c33-c9c3-44dd-a5cd-2bd6b919eeda.jpg: a linha Pedir correção está sem ícone, enquanto Imprimir pedido, Pagamento, Editar pedido e Solicitar cancelamento já usam ícone à esquerda. Pedido explícito: “pedir correçao esta sem icone, padronize conforme as demais linhas e aplique em todos os elegiveis”. Autoriza registrar decisão/contrato/linha de base e aplicar a padronização visual solicitada.

Evidência local verificável: OrderActionsMenu.tsx:280–289 e 595–602 têm as duas linhas Pedir correção sem ícone; ambas reutilizam actionClass (min-h-11, gap-3 e fonte canônica). As demais ações do mesmo arquivo usam ícones lucide-react com size-5 shrink-0 e aria-hidden. DispatchPanel.tsx:633 e OrderConferenceBoard.tsx:676 já usam MessageSquareWarning para comunicar problema/correção.

## Implementação aprovada

- Reutilizar MessageSquareWarning de lucide-react nas duas linhas Pedir correção do componente OrderActionsMenu: menu Ações do pedido e menu Correções e trocas. Mesmo size-5 shrink-0, traço padrão e aria-hidden=true das linhas vizinhas; herdar a cor já aplicada à ação em dia/noite. Não criar controle ou variante local.
- A correção alcança todos os consumidores do menu compartilhado quando a ação já é elegível: Balcão/PDV, Mesas, Atendimento/Cardápio, Encomendas, Produção e Conferência. Delivery e Caixa conservam a condição atual que omite esta ação. Não habilitar ações novas.
- Preservar texto/nome acessível, área de toque, ordem, gap, fonte, fechamento e destino do diálogo; sem nova consulta, mutação, regra, permissão, preço, dado real, backend ou ambiente. Não alterar outras ações por associação.
- Conferir menu mobile e temas com componentes reais e dados isolados; executar suíte existente do menu e correções/trocas, tipos/lint/formato pertinentes e npm run guard:all. Sem novos testes que apenas espelhem a inclusão do ícone. Sem staging, commit ou push.
