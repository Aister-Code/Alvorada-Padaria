# DEC-CATALOGO-384 — Ícones canônicos de edição contextual

Status: approved_later.

## Aprovação humana verificável

Em 19/10/2026, nesta conversa, o usuário aprovou: “Aprovado, implemente os ícones em todos os elegíveis, nos modos dia e noite, mantendo as permissões atuais e o texto nas ações de confirmação.”

A proposta imediatamente anterior enumerou entrega, forma de pagamento, entregador já designado, cliente/endereços, produtos do carrinho, contas/maquinetas e mensagens rápidas. A proposta original colocou o lápis independente à direita de Entrega, antes da seta, abrindo o mesmo editor e retirando a linha Alterar entrega. Pedido e usuários foram apresentados como referência existente.

Screenshot fornecido pelo usuário: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-1497a2ca-861c-43a3-8aa9-5e943e5ca6a0.jpg.

## Decisão aprovada

- Reutilizar o lápis canônico e o Button ghost, size icon, área de toque de 44px, já usados em OrderActionsMenu (ações da seção Pedido), em todos os controles de edição contextual elegíveis. Extrair um único componente para evitar variantes locais.
- Entrega: lápis junto ao título Entrega, independente do expansor, abrindo o formulário existente no diálogo operacional canônico; remover a linha redundante Alterar entrega. Forma de pagamento: lápis junto ao resumo, com editor existente e opções preservadas.
- Entregador já designado: nome visível e lápis; manter a designação inicial com texto. Preservar o caminho atual de atribuição e a confirmação de gravação.
- Demais edições com alvo claro ao lado (cliente/endereço, item/produto, conta, maquineta, mensagem rápida/administrativa e recebimento) usam o mesmo lápis com nome acessível completo. Usos equivalentes existentes de lápis em Pedido e usuários delegam ao componente único.
- Preservar textos das ações de salvar, solicitar, receber, confirmar, concluir, cancelar, retornar, resolver e outras decisões operacionais. Preservar os rótulos de opções/configuração do montador de pizza e as ações nomeadas de menus, que não são edições contextuais ao lado do alvo.
- Manter todos os gates locais e do servidor, queries, payloads, confirmação gerencial, bloqueios de envio, estados e autorização de unidades/papéis. A mudança é de apresentação e abertura do editor. Não alterar backend, schema, dados reais ou permissões.
- Aplicar em dia/noite, mobile/desktop, com nomes acessíveis e foco visível. Sem staging, commit, push ou publicação externa.

## Evidências locais anteriores à implementação

Cópias e hashes em C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa384/before e source-before.json.

- src/pages/operations/OrderActionsMenu.tsx: seção Pedido usa Button ghost/icon size-11 rounded-full e Pencil size-5 (linhas 422–445 na linha de base).
- src/pages/operations/OrderFulfillmentControl.tsx: canChangeFulfillment e fulfillmentOptions.eligible condicionam o editor; o formulário já decide Salvar entrega/Solicitar alteração.
- src/pages/operations/OrderPaymentDetails.tsx: data.canEdit, data.canReceive e escopo financeiro determinam edição/recebimento.
- src/pages/operations/CourierAssignment.tsx: atribuição por período, versão e nonce existentes.
- src/pages/catalog/_components/InlineOrderSection.tsx: ações independentes antes do expansor.
- Demais arquivos permitidos: levantamento de controles Editar com alvo contextual verificável nesta conversa; baseline preservada antes das mudanças.

## Complemento do levantamento e montagem

A edição contextual de taxas de entrega também usa o componente; mantém a revisão concorrente, reset de rascunho e bloqueio de envio existentes. O controle de carrinho legado do WhatsApp conserva seu handler anterior.

Para exibir o lápis autorizado no título/resumo sem exigir expandir, os controles de entrega e a consulta existente de permissão do pagamento montam no cabeçalho. Recebimentos e detalhes financeiros continuam montando ao expandir. Endpoints, credenciais, gates e payloads permanecem iguais. Os mesmos formulários usam OperationalDialog e bloqueiam fechar durante envio.
