# DEC-CATALOGO-691 — Escala recorrente e entregador em Prontos

O usuário aprovou a DEC-CATALOGO-691, a atualização do contrato e da linha de base, a inclusão de `convex/schema.ts`, a implementação do Visualize e a configuração de um entregador fictício semanal no preview do pedido 000007.

- [Visualize aprovado](<C:/Users/aiste/.codex/visualizations/2026/11/27/01a21d6d-ad62-7d61-8130-d618555bf6ee/entregadores-e-escala.html>)
- [Entregadores por período e designação](DEC-CATALOGO-382-fonte.md) e [modelos de horários](DEC-CATALOGO-565-fonte.md)

Na ficha em Prontos, apresentar o único nome disponível pelo período. A seleção sugerida acompanha a escala até a liberação. A liberação verifica a disponibilidade atual e confirma a atribuição. Com mais de um disponível, a escolha é por pedido no seletor existente. Atribuições existentes seguem a DEC-CATALOGO-382.

O gerente pode vincular um ou mais entregadores ao turno com frequência semanal, dias selecionados e vigência, ou à escala diária de expediente completo. O expediente usa a configuração da unidade. O turno noturno pode terminar no dia seguinte. Uma exceção ajusta os entregadores, substitui alguém, encurta ou cancela o período na data escolhida.

O acerto por pessoa usa o valor combinado multiplicado pelos minutos trabalhados confirmados, divididos pelos minutos originalmente previstos, com arredondamento para centavos. Um período interrompido ou cancelado conserva o tempo efetivamente trabalhado. O resultado é uma prévia e um registro gerencial para acerto.

No menu Entregadores por período, o usuário aprovou o [Visualize da configuração semanal](../../../dist-ssr/visualize/escala-semanal-entregadores.html). O formulário começa em Nova escala e, ao escolher Semanal, mostra os sete dias marcados. Cada dia pode ser alternado e Toda a semana seleciona ou limpa todos em um toque, com indicação da seleção parcial. Salvar escala fica no rodapé de Nova escala. Exceções e acerto e Horários ficam em abas próprias, com as ações de cada rotina.
