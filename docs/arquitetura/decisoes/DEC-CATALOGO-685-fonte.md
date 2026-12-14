# DEC-CATALOGO-685 — Produção no setor e na linha do tempo do pedido

Em 27/11/2026, na conversa **Mostrar conversa de ontem**, o usuário pediu retirar Produção dos menus, pois as etapas já aparecem no pedido e podem ser acompanhadas pelo setor responsável ou pela gerência. Depois de ver a proposta, confirmou “Sim, aprovo a DEC-CATALOGO-685 e autorizo atualizar o contrato e a linha de base. Pode implementar conforme o Visualize, mantendo o acesso do setor e o acompanhamento do gerente na linha do tempo.”

O [Visualize aprovado](<C:/Users/aiste/.codex/visualizations/2026/11/27/01a21d6d-ad62-7d61-8130-d618555bf6ee/inicio-sem-producao.html>) mostra o recorte do Início em que PDV vem logo após Caixa e o fluxo **Abrir Presencial → Ver pedido → Histórico do pedido**.

- Retirar do Início do gerente e do proprietário o cartão Produção com seu resumo e a ação Abrir Produção. Substituir as regras da DEC-CATALOGO-651 e da DEC-CATALOGO-652 para esse cartão.
- Retirar da navegação geral os atalhos para a fila de Produção decorrentes apenas do perfil gerencial. A função operacional de Produção continua disponível para o perfil do setor e para quem recebeu essa função na unidade. A fila, as permissões do setor e as etapas e eventos dos pedidos seguem as fontes existentes.
- A gerência acompanha o preparo no histórico do pedido. O rótulo Histórico do pedido vem de `src/pages/presencial/page.tsx`. Os eventos da linha do tempo vêm de `src/pages/acompanhamento/_components/EventoTimeline.tsx`. Os demais destinos do painel seguem a DEC-CATALOGO-614.
