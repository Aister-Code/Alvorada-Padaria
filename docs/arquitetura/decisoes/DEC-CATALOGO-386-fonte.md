# DEC-CATALOGO-386 — Correção no setor e nova conferência

Status: approved_later. Data: 19/10/2026.

## Fonte humana

Nesta conversa, após a explicação do fluxo atual da DEC385, o usuário propôs: “nao seria melhor encaminhar o problema ao setor responsável, ter um botão Corrigido e depois devolver para nova conferência? como vc sugere organizar esse fluxo mantendo as permissões atuais?”

Proposta apresentada: “Problema informado → Correção no setor → Corrigido → Nova conferência → Encaminhamento ao destino”; identificar item/motivo/setor pela origem, gerência acompanha, colaborador autorizado do setor registra Corrigido, conferidor designado ou gerência reconfere; problemas restantes bloqueiam a reconferência. Uma linha de estado e próxima ação; detalhes no histórico. Retornar etapa permanece gerencial, quem não possui autorização solicita, quem já possui pode encaminhar diretamente. Corrigido não libera o pedido.

Aprovação explícita: “Aprovado, implemente o encaminhamento ao setor responsável, o botão Corrigido e a nova conferência em todos os elegíveis, dia e noite, mantendo as permissões atuais e a autorização da gerência para retornar etapas.”

## Regras aprovadas e aplicação

1. Complementa DEC385: problema novo identifica item/motivo e setor, usando a rota factual do item; problemas de embalagem são destinados à separação/embalo. Sem inferir setor pelo nome do produto. Permitir problemas em mais de um setor, sem liberar enquanto existir correção pendente.
2. Registrar pendência persistente e aviso interno ao setor/estação autorizado, gerência e remetente; pessoa da unidade sem a função/posto necessário não ganha acesso por receber aviso. Pendências ficam acessíveis nos postos e na Central, e o mesmo controle acompanha o pedido nos elegíveis de Delivery, encomendas, Balcão, Mesas, catálogo interno e separação.
3. Problema que exige reabrir preparo aguarda autorização gerencial. Reutilizar o comando de retorno e todos seus bloqueios existentes (financeiro, cancelamento, saída, serviço, versão), sem reimplementar retorno permissivo. Gerente pode autorizar diretamente; falha mantém a solicitação pendente. Embalagem sem retorno não altera etapa de preparo.
4. Corrigido apenas por quem pode executar o trabalho no setor/posto do item, ou gerência, na unidade e sessão válidas. Preparo necessário deve estar concluído; registrar responsável/horário/revisão. Não concede edição comercial, cancelamento, recebimento ou pagamento. Alteração de conteúdo/novo retorno invalida comprovação anterior de correção quando aplicável.
5. Após todas as correções, Aguardando nova conferência / Conferir novamente. Só conferidor autorizado ou gerência confirma. Nova conferência válida encerra o impedimento ativo, conserva os eventos e habilita a liberação própria do destino; Corrigido nunca libera automaticamente. Erro persistente volta ao mesmo ciclo com novo registro.
6. Uma próxima ação principal, OperationalDialog, DeliveryActionButton, OrderSummaryCard e controles canônicos. Textos de confirmação conservados. Sem nova seção Conferência do pedido ou nova variante visual. Dia/noite, mobile/desktop, estados ocupado/erro/conflito/idempotência.
7. Compatibilidade com registros antigos: nenhum pedido já liberado/servido/retirado é reaberto automaticamente. Pendências legadas seguem visíveis e podem ser encaminhadas pelo formulário novo. Preservar autorizações das DEC385/382, incluindo divergência autorizada pelo entregador após liberação.
8. Ativação somente local após testes, guards, backup consistente e verificação de arquivos protegidos. Sem codegen, alteração de índices, staging, commit, push ou publicação externa. Não executar correções em pedidos reais na validação.

## Evidência local consultada antes da edição

- convex/operations/returns.ts: authorize, allowedTargets e apply; somente gerência retorna etapa, respeitando fatos operacionais/financeiros.
- convex/operations/preparationReturns.ts: retorno de item em preparo também gerencial.
- convex/production/stations.ts, production/board.ts, catalog/preparation.ts e venda/presencialPreparation.ts: postos atribuídos, rotas e conclusão física existentes.
- convex/operations/fulfillment.ts e fulfillmentContracts.ts: conferidor designado, revisão atual, registros de impedimento/confirmação/liberação.
- convex/administration/central.ts e componentes da Central: destinatários/avisos internos, ciência não altera fatos operacionais.
- DEC-CATALOGO-385-fonte.md e DEC-CATALOGO-382-fonte.md; baseline e cópias originais em qa386 desta conversa.
