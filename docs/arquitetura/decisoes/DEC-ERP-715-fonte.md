# DEC-ERP-715 — Centro de Atenção por blocos

A prévia dist-ssr/visualize/central-de-atencao-por-blocos.html foi aprovada para implementação. A DEC-ERP-715 foi confirmada na conversa de 02/12/2026.

- Abrir o Centro de Atenção com os blocos Pedidos & Preparo/Conferência, Entregas & Acerto, Caixa & Financeiro e Equipe & Agenda. Ocorrências de cadastro e estrutura ficam em um bloco auxiliar.
- Mostrar contadores do mesmo recorte consultado na lista e carregar somente um bloco por vez. Manter os filtros Em aberto, Prioridade alta e Com outra pessoa.
- Na revisão após o commit `868743c`, foi solicitado alinhar o título Pendências do turno com o rótulo Exibir e manter Unidade em largura total abaixo. A prioridade alta aparece em uma pílula de uma linha, com o mesmo rótulo usado no filtro.
- Abrir ações contextuais na Central com os controles e as autorizações dos fluxos de origem. Vincular a atualização de cartões e contadores aos estados reativos da unidade.
- Tratar ciência como registro de leitura. A reatribuição de entrega mantém a pendência até o aceite do novo entregador. A autorização da diferença do turno e a confirmação da movimentação física são etapas distintas.
- Disponibilizar arquivamento somente para pedidos identificados de forma confiável como homologação, sem pagamento ou saída, com confirmação e histórico. O texto livre do pedido não comprova essa classificação.
