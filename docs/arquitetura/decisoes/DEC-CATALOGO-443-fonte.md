# DEC-CATALOGO-443 — Comanda sem consumo enxuta

## Fonte e aprovação verificáveis

Na conversa local, o usuário perguntou: “comanda aberta e sem consumo pode ser fechada sem informar motivo, seria interessante uma tela mais enxuta nesse cas, o q vc acha?”

Foi proposta tela com número da mesa, cliente quando informado e Sem consumo; Adicionar consumo como ação principal, Fechar comanda como secundária; fechamento sem formulário de motivo, confirmação Comanda fechada e retorno ao mapa; histórico automático Fechada sem consumo, colaborador, data e hora. A mesa só fica Livre se não houver outra comanda aberta nela. A proposta restringiu o fechamento simples à ausência de itens ativos e de pagamento registrado.

Aprovação literal seguinte: **“Aprovado, registre a decisão e implemente a tela enxuta para comanda sem consumo, com Fechar comanda sem motivo e histórico automático, preservando as validações e as outras contas da mesa, dia e noite. Atualize o preview mobile.”**

## Implementação autorizada

1. A elegibilidade deve derivar da leitura autorizada da comanda, itens ativos e registro financeiro no servidor. Total zero isoladamente não define comanda vazia. Manter verificação de versão, autorização, unidade, identidade comanda/pedido, recebimento/venda, cancelamento, saída e idempotência existentes em changeState.
2. Na comanda elegível selecionada e na entrada de uma única conta vazia da mesa, usar a tela enxuta canônica de Mesas com identificação permanente, Sem consumo e as duas ações aprovadas. Carregar detalhes para confirmar a elegibilidade; não antecipar o fechamento por uma projeção incompleta. Não exibir rodadas, pagamento, total zero ou controles de preparo sem utilidade nessa tela. Preservar a inclusão de consumo pelo seletor canônico de produtos e os demais fluxos.
3. Fechar comanda chama a operação existente sem novo motivo digitado, mostra Comanda fechada e retorna ao mapa após sucesso. Em erro/conflito, permanecer na comanda sem publicar sucesso. Bloquear duplo envio e preservar o requestId idempotente.
4. Registrar automaticamente o evento Fechada sem consumo com ator e horário. Preservar o estado técnico e o motivo automático existentes, sem apagar ou reclassificar registros antigos. O histórico existente deve apresentar o novo evento com texto legível.
5. Não alterar configurações da mesa, agrupamentos ou outras comandas. A ocupação continua derivada das contas abertas existentes: fechar uma conta não libera outra conta ou mesa agrupada.
6. Aplicar a composição dia/noite, escala e controles canônicos das DEC440/442. Preview isolado com dados identificados e demonstração local de fechamento, retorno e conta remanescente; todas as escritas reais devem ficar bloqueadas.

## Limites e validação

Não executar fechamento de comanda real, criar mesas ou alterar os atendimentos #000007/#000008. Não alterar login, permissões, pagamentos ou migração de estados. Não adicionar formulário, modal de motivo ou CTA intermediário. Validar elegibilidade, zero com item ativo, proteção financeira, outra conta/grupo, histórico, conflito/idempotência, navegação e uso no mobile dia/noite; executar npm run guard:all.

Referências locais da situação anterior: convex/venda/mesas.ts, mutation changeState, e src/pages/presencial/TablesPanel.tsx, componente Comanda. Linha de base externa: C:/Users/aiste/AppData/Local/AlvoradaERP/qa443/before.json. Sem staging, commit ou push.
