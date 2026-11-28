# DEC-CATALOGO-479 — cabeçalho da revisão de pedido

Fonte humana em 2026-10-28: “apenas ajuste o espaço entre a linha abaixo de editar pedido e o inicio do item, inclusive seria interessante se o numero do pedido ficasse na frente de editar pedido, e o nome do consumidor abaixo de editar pedido, assim o cabecalho ficaria mais organizado e claro, separando se do itens [...] ao inves do botao fechar, poderia ter um back no lugar e o tres pingos no lugar do x”.

Referência visual verificável: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-revisao-itens-478/review-day.png e review-night-large.png; prévia da conversa https://padaria.local:5203/.codex/qa/478-mobile.html?theme=night&scale=large.

Distribuição explicitada na resposta: Voltar à esquerda, Editar pedido e #000024 na primeira linha, consumidor abaixo do título, menu existente no canto superior direito; divisória após o cabeçalho e respiro curto até os itens. O espaço redundante atual vem da identificação e do menu em linhas próprias no corpo.

## Escopo aprovado e critérios

- Ajuste visual somente no resumo de edição de pedido da DEC478 e seus consumidores compartilhados. Não alterar itens, preços, pagamentos, etapas, rascunhos, permissões, persistência, cancelamento, textos de confirmação ou regras de saída.
- Estender OperationalDialog com uma composição opcional de navegação, identificação, subtítulo e ações; reutilizar HeaderSurfaceBackButton e o mesmo OrderActionsMenu. Não criar botões equivalentes locais. Os demais diálogos e a confirmação de cancelamento conservam seu cabeçalho anterior por padrão.
- Voltar usa a mesma função onClose anterior: retorna à ficha de origem sem salvar mudanças pendentes, como o X fazia. Não é o histórico do navegador. Durante salvamento continua bloqueado, como a saída por Escape/clique externo.
- Número no cabeçalho ao lado de Editar pedido; consumidor abaixo, sem repetir no corpo. Menu mantém todas as ações, tamanho do alvo, comportamento, permissões e bloqueios atuais. Não adicionar atalhos ou ações.
- A divisória canônica permanece abaixo do cabeçalho. A lista começa com o padding compacto já existente do diálogo, removendo as linhas de identidade e menu do corpo. Número permanece legível, sem corte; nome longo pode quebrar quando necessário. Dia/noite e escala de leitura usam os tokens existentes.
- Conferir mobile em dia/noite e texto ampliado com dados isolados existentes; nenhum pedido real será alterado. Verificar o mesmo endereço do atalho https://padaria.local:5173/. Não alterar servidor, manifesto, worker ou backend.

Fontes de implementação verificáveis: OperationalDialog.tsx (Dialog.Title, header, CloseButton, busy e scroll), HeaderSurfaceBackButton.tsx (alvo de 44px), CatalogChoicePrimitives.tsx (tipografia canônica), OrderChanges.tsx (identificação/menu no corpo) e OrderActionsMenu.tsx (ações e permissões existentes). A DEC479 substitui apenas a apresentação do cabeçalho/respiro do resumo da DEC478.
