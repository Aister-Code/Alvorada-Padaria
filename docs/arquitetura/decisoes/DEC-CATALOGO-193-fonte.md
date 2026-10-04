# DEC-CATALOGO-193 — Fonte de aprovação

Conversa local de 2026-10-03. O usuário propôs colocar o ponto de interrogação antes de Ajuda, como na tela inicial, e pediu mapear os elegíveis sem ícone.

Avaliação apresentada: Sacola recolhida e aberta, ficha de produto na inclusão e edição, montagem e edição de pizzas usam o mesmo CatalogHelpTrigger nos rodapés. A Ajuda flutuante e contextual já usa HelpCircleIcon. Proposta: reutilizar esse ícone branco de 16 px antes de Ajuda nos rodapés, preservando a cor do botão principal, a divisória, os alvos de toque e as ações independentes.

O usuário respondeu “perfeito, implemente entao”. Foi solicitada autorização para registrar DEC-CATALOGO-193, complementando a regra textual da DEC-CATALOGO-189. O usuário respondeu “autorizo”.

Referência verificável: CatalogHelpTrigger em src/pages/catalog/page.tsx. A mudança deve ser centralizada nas variantes dock e dockIcon. As variantes floating/contextual e todo o conteúdo da Ajuda permanecem preservados.
