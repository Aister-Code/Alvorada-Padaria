# DEC-ERP-719 — Gestão no rodapé do Início

Fonte: solicitação de mover Gestão para o rodapé antes do Lote 3B e resposta explícita “confirmo” à DEC-ERP-719 na conversa de 02/12/2026. O ponto de partida é o Início com cartões operacionais da DEC-ERP-714 em `src/pages/dashboard/page.tsx`.

- No Início com cartões, a ordem das rotinas autorizadas é Delivery, Mesas, Balcão, PDV e Caixa. O card Gestão sai da lista. A rota própria Minhas entregas permanece disponível conforme o perfil.
- O rodapé distribui igualmente em uma linha Início, Pedidos e Atenção. Dono e Gerente com sessão operacional têm Gestão como quarto atalho. O atalho abre a Central de Gestão existente e seus quatro grupos, com as autorizações da unidade.
- O Guia do Início, a Lista Geral e a Busca mostram a nova posição. Estoque e Conciliação e repasses têm atalhos próprios na Busca, conforme o acesso do colaborador. O Checklist Vivo orienta a conferir a ordem e as permissões no celular.
- A DEC-ERP-714 continua como referência da estrutura da Gestão, do Caixa e de Equipamentos do turno.
