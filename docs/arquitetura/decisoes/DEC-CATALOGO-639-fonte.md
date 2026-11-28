# DEC-CATALOGO-639 — Mídias e liberação direta em Prontos do Delivery

> gostei, implemente exatamente como no Visualize só em Prontos do Delivery, com foto, vídeo e áudio no ⋮ e liberação direta quando todos os itens estiverem conferidos e sem pendências. atualize pelo mesmo atalho do Redmi.

Aprovação nesta conversa. Referência `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/prontos-midia-e-liberacao.html`.

- Reutilizar o controle canônico de foto, vídeo, áudio e arquivo no registro de problemas de Prontos. Vincular os anexos ao registro e exibi-los na conferência da ocorrência.
- Em Prontos do Delivery, **Liberar para entrega** confirma e libera na mesma operação, com os itens conferidos na versão atual e as pendências resolvidas. Esta decisão substitui a etapa separada da DEC-CATALOGO-633 nesse fluxo. Preservar as autorizações e os requisitos de entregador e troco.
- Preservar marcas válidas dos itens que não mudaram. Correções de embalagem e identificação mantêm a conferência do conteúdo. Invalidar a marcação do item afetado quando o problema envolver o conteúdo, quantidade ou preparo.
- Atualizar a prévia pelo HTTPS local existente.

Revisão solicitada nesta conversa. O Visualize permite desmarcar até a liberação, conforme `itemCheck.disabled = released`. Ao desmarcar um item, sua conferência anterior deixa de servir para liberar. O botão de liberação recolhido segue a altura visual de 34 px do controle `data-ready-correction-compact` em `orderCardSurfaces.css`, com área de toque de 44 px no mobile.
