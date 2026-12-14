# DEC-ERP-706 — Escala diária com conciliação de funções e orientações

Em 30/11/2026, o usuário aprovou na conversa a prévia móvel `dist-ssr/visualize/escala-dia-e-rotinas.html` e confirmou: “Sim, aprovo a DEC-ERP-706 e esse escopo”.

- Dia abre por padrão, com seletor de unidade, navegação por data, filtro de turno e botão Escalar colaborador. As demais visões são Semana, Mês e Histórico.
- Cada ficha reúne as funções e horários da pessoa no turno. Conciliar inclui outra função. Trocar ou remover atua sobre a função escolhida.
- Solicitar tarefa leva a pessoa, a data, o turno e a função para a Agenda. Correção ou orientação admite texto, áudio, vídeo, foto ou imagem anexada com o compositor já usado no ERP. O destinatário lê a orientação e abre os anexos na Agenda.
- Meses encerrados só admitem consulta. Hoje e datas futuras continuam editáveis por quem já administra a escala. Em dia anterior do mês vigente, o Convex valida o PIN do Dono ou Gerente da sessão e registra quem autorizou. Esse requisito sucede a regra de retificação da DEC-ERP-704.
- A visão usa as escalas reais da unidade e mantém os vínculos dos períodos e pedidos de entrega já registrados.

## Expansão de dias e turnos

O usuário aprovou a prévia móvel `dist-ssr/visualize/escala-semana-dias-e-turnos.html`. Na Semana, cada data pode abrir ou fechar na própria aba, inclusive com mais de um dia aberto. No Dia e nas datas abertas da Semana, cada turno pode recolher ou mostrar as fichas, mantendo seu total de pessoas visível. As ações e a auditoria de cada ficha usam a data e o turno exibidos.
