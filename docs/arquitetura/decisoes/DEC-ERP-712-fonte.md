# DEC-ERP-712 — Maquinetas, Turnos de entregadores e filtros da Escala

A prévia `dist-ssr/visualize/maquinetas-turnos-escala.html` e a DEC-ERP-712 foram aprovadas na conversa junto com o checkpoint separado das abas de Turnos e da correção de abertura do Menu · Delivery.

- Maquinetas usa cabeçalho com identificação e situação, duas colunas de custódia, pedidos expansíveis com contador e valores de cartão registrados e a ação principal de recebimento físico quando autorizada. O rodapé de retorno abre o Acerto. A devolução física e o retorno da saída continuam independentes.
- Turnos e horas dos entregadores separa o formulário dos períodos ativos e mantém Nova escala, Exceções e acerto e Horários. A orientação geral de preenchimento fica no Guia do Delivery.
- Escala de colaboradores abre no dia atual. Unidade, busca por nome ou código, turno, modos e navegação ficam em Filtros e período, inicialmente recolhido. Permanecem as permissões e regras de Histórico e de autorização retroativa.

Na revisão no aplicativo, a referência para Maquinetas é `dist-ssr/visualize/menu-delivery-e-maquinetas.html`. A ficha oficial exibe o operador e a data e hora da retirada no quadro de custódia e dá destaque à ação disponível para a situação. O acordeão abre inicialmente quando a devolução física está pendente. Em Turnos, usar o título **Formulário de novo período** e manter **Períodos ativos** como um cartão separado. Em Escala, mostrar **Hoje** acima de **Filtros e período**.

A revisão mobile de Maquinetas segue também os cartões individuais com borda da prévia `maquinetas-turnos-escala.html`, conforme o comparativo enviado na conversa. O selo permanece à direita quando o número do terminal quebra em mais de uma linha. Com a maquineta no Caixa, o responsável cabe em uma linha. A edição, o registro de problemas e o histórico ficam em uma faixa secundária compacta.
