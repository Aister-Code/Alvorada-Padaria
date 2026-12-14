# DEC-CATALOGO-618 — Etapas visíveis e ficha de Recebidos no Delivery mobile

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-618, atualizar o contrato e implementar as seis etapas com os contadores no topo e a ficha de Recebidos conforme o Visualize. Depois atualize o mobile pra eu conferir no Redmi.”

## Fontes

- Visualize aprovado: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-redmi-etapas-no-topo.html, SHA-256 7E5DCADDB5CFB75C0804680B42AA6E9128D60F0C19C387C1037FDA4138A801BF.
- `src/pages/dashboard/_lib/orderNavigation.ts`, `src/pages/catalog-reception/page.tsx` e DEC-CATALOGO-617 para etapas, contadores, permissões e próxima ação.

## Escopo

- Usar duas linhas de três botões no topo do Delivery mobile, na ordem Recebidos, Em preparo, Prontos, Entrega, Acerto e Concluídos. Selecionar a etapa diretamente e usar os contadores e avisos existentes. Reunir no menu o acesso às demais filas e manter a navegação atual no desktop.
- Na ficha de Recebidos, priorizar identificação, origem, tempo na fila, nome do cliente, endereço disponível, quantidade, pagamento e total. Usar os detalhes e a ação de preparo ou revisão já presentes.
- Manter Solicitações e Urgente em posição secundária conforme o Visualize. A pergunta sobre reduzir ou esconder esses acessos pede uma avaliação à parte.
