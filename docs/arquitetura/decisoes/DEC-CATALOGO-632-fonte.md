# DEC-CATALOGO-632 — Pendências nos pedidos e no menu do Delivery

## Aprovação

Em 19/11/2026, nesta conversa, o usuário autorizou a decisão e a atualização da prévia no mesmo atalho do Redmi.

> sim, autorizo a DEC-CATALOGO-632. implemente exatamente como no último Visualize só no Delivery, com as pendências no topo do menu e o sino pulsando só quando chegar uma nova. atualize o mobile pra eu conferir no Redmi pelo mesmo atalho.

## Escopo e fontes

- Referência visual e de interação em `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/delivery-menu-pendencias-compacto.html`.
- Somente em Delivery, remover o botão de sino separado e dar largura igual aos seis botões da grade mobile. Altura mínima de 44 px, nome, total de pedidos e contador de pendências em uma linha. Usar divisor e alerta somente quando houver pendência da etapa.
- Usar ocorrências abertas que o operador esteja autorizado a tratar, na etapa atual do pedido, com resolução própria e permissões vigentes da DEC-CATALOGO-629. Uma ocorrência tem uma identidade. Espelhos da mesma ocorrência não contam novamente.
- Manter **Ver mais / Ver menos** e a posição da ação da DEC-CATALOGO-631. Mostrar o verbo específico para uma pendência e uma lista de escolha quando houver mais de uma no mesmo pedido.
- Colocar pendências autorizadas de outros setores no topo do menu. O sino agregado permanece visível até a última resolução. Abrir a lista marca as ocorrências como vistas para o sinal visual. Uma ocorrência nova reativa o pulso. Atualização de versão de uma ocorrência vista preserva seu estado visual. Respeitar a preferência de movimento reduzido.
- Atualizar somente o preview local HTTPS existente de acordo com `docs/operacao/PREVIEW-LOCAL.md` e `docs/padroes/HttpsLocal.md`.
