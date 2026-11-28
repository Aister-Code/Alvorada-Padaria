# DEC-CATALOGO-332 — Todos por setor, ações de pedido e fechamento de menus

Status: approved_later. Fonte verificável: conversa local de 10/10/2026; após a proposta enumerada abaixo o usuário respondeu literalmente: “implemente, aprovado”.

## Proposta aprovada e sequência

1. Todos do Delivery agrupado pela próxima ação: Atendimento (terracota), Preparo (oliva), Separação e conferência (verde profundo), Expedição (âmbar), Entregas (grafite), Caixa (dourado sóbrio), Finalizados e cancelados (cinza). Cor no título/indicador; cards canônicos preservados; noite com contraste ajustado.
2. Um card por pedido, mais antigos primeiro dentro do setor. Trabalho paralelo indicado no card; arquivo final recolhido. Preparo acompanha a rotina existente da cozinha, sem exigir uso de celular.
3. Três pontos na extrema direita do cabeçalho de detalhe: Editar pedido, Retornar para setor real, Ver histórico, Solicitar cancelamento separado/vermelho. Ação principal visível fora do menu.
4. Retorno específico com motivo, colaborador, horário e destino. Preservar histórico. Com pagamento, saída, entregue ou serviço confirmado, seguir correção/ocorrência existente, sem desfazer os fatos.
5. Detalhes elegíveis: Delivery/Atendimento, Entregas, Caixa, Balcão, Mesas; Separação com ações próprias. Produção só acrescenta ações comerciais para perfis já autorizados, sem ampliar permissões.
6. X no menu três listras, canto superior direito do painel e visível durante rolagem; principal de todos os perfis e WhatsApp manual.
7. X em Funções disponíveis, preservando nome/perfil/função.
8. X em Compartilhar cardápio, mesma linha do título.
9. Filas Delivery/Entregas/Presencial: preservar X mobile existente e adicionar no desktop.
10. X apenas no trecho expandido de Outros acessos; linha principal de ícones fixa.
11. Preservar X já existentes em filtros, formulários, pendências, mensagens, agenda, ajuda e painéis do cardápio. Expansões inline/selects pequenos conservam chevron.
12. Validar dia/noite, P/M/G, cabeçalhos, rolagem, permissões e fechamento; comunicar conclusão de cada número.

## Evidências locais e limites

- CatalogReceptionPanel.tsx: OrderHistoryPage apresenta Todos sem agrupamento. tracking.ts:operatorOverview lê origem catalog e retorna workState/sectors/financialState/serviceConfirmed; preservar essa origem.
- OrderChanges.tsx: cancelar no Editor envia solicitação; changes.ts: somente gerente/proprietário autoriza. Reutilizar esse fluxo e seus guards, sem cancelamento direto.
- preparation.ts: start/complete; fulfillment.ts: impediment devolve à mesma fila; dispatch.ts: return_cancelled é retorno físico distinto. Não apagar fatos de aceite, pagamento, serviço, entrega ou cestinhas.
- Retorno novo conservador: gerente/proprietário autorizado pelo gate existente; destinos apenas para setores reais com trabalho concluído ou conferência/liberação a refazer. Reabrir projeções de trabalho com nova revisão, mantendo eventos anteriores e gravando evento de retorno. Sem desaceitar pedido, estorno automático ou editar preços.
- DashboardMenu, StaffActions, CatalogShareAction e trecho expandido OperationalDock não têm X; OperationalQueuePicker já tem mobile; OperationalDialog/HeaderSurfaceCloseButton são os fechamentos canônicos.
- Decisões 331/330/328 definem seletor, régua, fonte, permissões de WhatsApp e dock; permanecem referências de base.

Contrato e captura inicial registrados antes dos edits funcionais. Sem staging, commit, push, publicação, alteração de usuários/PINs, generated ou pedidos reais. Testes isolados e conferência fictícia. Pré-condições inválidas falham sem alterar fatos.
