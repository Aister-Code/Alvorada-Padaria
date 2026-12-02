# DEC-ERP-720 — Andamento pela linha Entrada

Fonte: pedido de correção com dois prints de Ações do pedido, com Pedido aberto e recolhido, e resposta explícita “confirmo” à DEC-ERP-720 na conversa de 02/12/2026. A versão anterior do painel com Voltar às ações do pedido consta no commit `3f63fca`.

- A setinha de Pedido controla somente o acordeão das ações. A linha Entrada permanece integrada ao grupo, aberta ou recolhida, e ganha uma seta discreta à direita para abrir diretamente o Andamento.
- Reutilizar o painel existente com entrada, tempo decorrido, etapas, prioridades e previsão de entrega quando disponível. Ao voltar às ações pelo painel, preservar o estado do grupo Pedido. O relógio da ficha mantém seu acesso direto.
- Atualizar o Guia, a Lista Geral, a Busca e o Checklist Vivo, conforme a DEC-ERP-709.
