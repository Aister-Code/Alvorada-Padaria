# DEC-CATALOGO-394 — Destino de retorno e campo acima do teclado

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Pedido nesta conversa: “quando escolho o icone de retornar deveria ter a opcao para qual setor, pois assim facilita para a solucao. o q vc acha? obs. ajuste a rolagem para qndo clicar em registrar problema, pois o campo fica emcoberto pelo teclado.”

Aprovação posterior à consulta “Aprova unificar o ícone Retornar para mostrar os setores permitidos ao pedido, mantendo motivo obrigatório, confirmação e autorização gerencial?”: **“Sim, implementar essa escolha”**.

## Evidências e alcance

- OrderActionsMenu.tsx:184–206 prefere SummaryPreparationReturn ao retorno entre setores. ReturnDialog:516–646 já lista availability.targets e exige destino, motivo, fingerprint atual e confirmação. O atalho por item tem prioridade e oculta esses outros destinos quando há preparo em andamento.
- ItemPreparationReturn.tsx:141–170 abre diretamente um item ou o seletor de itens, sem mostrar o setor. availability de preparationReturns.ts:49–141 limita gerência, estado, item e setor original. returns.ts:250–323 calcula os outros destinos elegíveis e bloqueia retorno após saída, entrega, serviço e registros financeiros. Nada autoriza escolher um setor sem trabalho correspondente ou contornar esses bloqueios.
- DispatchPanel.tsx:513–558 apresenta Registrar problema/Registrar solução e textarea inline sem ref, tratamento de foco ou observação do viewport visível. Os controles aparecem dentro de cartões e contêineres com rolagem; o teclado pode cobrir o campo. OperationalDialog.tsx já trata visualViewport para os demais formulários modais. useCheckoutFieldScroll.ts:10–45 contém a geometria canônica para revelar campo e próximo controle dentro dos limites visíveis.

## Implementação aprovada

1. No ícone do resumo, apresentar os setores fornecidos pelos dois leitores existentes, sem prioridade silenciosa do preparo sobre etapas concluídas. Reutilizar o seletor visual canônico extraído do ReturnDialog; não inventar setores, permissões ou novos tipos de retorno.
2. Selecionar setor e, quando houver mais de um caminho no mesmo setor, escolher o item em preparo ou a etapa já concluída. Um único caminho leva à confirmação existente, sem gravar. O preparo retorna apenas seu item ao setor original; o outro caminho usa returns.apply com alvo já permitido. A confirmação por item também identifica seu setor de destino. Motivo, confirmação, fingerprint, idempotência, revogação e autorização gerencial permanecem. Escolher setor não marca Corrigido, não encaminha pedido e não substitui a nova conferência da DEC386.
3. Reutilizar os controles compartilhados nos consumidores elegíveis, nos temas dia e noite. O seletor não acrescenta opção em pedidos bloqueados, itens pendentes, retirada ou mesa sem etapa elegível. Fonte de nomes: sectorReturnTargetNames, mantendo Conferência como rótulo já aprovado para separacao.
4. Ao abrir Registrar problema ou solução, revelar o campo sem gravar ou abrir teclado à força. Quando o campo receber foco e o teclado/viewport mudar, ajustar a rolagem do contêiner real para manter campo e Salvar visíveis quando couberem; priorizar o campo quando não couberem. Reservar espaço temporário abaixo do formulário para permitir a rolagem, restaurá-lo ao fechar e remover listeners/frames. Reutilizar a geometria do checkout sem alterar seu comportamento. Não reduzir fontes ou mudar confirmações/handlers.

## Preservação e validação

Proteger backend, schema, dados, autenticação, dependências, notificações e configuração. Comunicação externa em espera: nenhum envio real, publicação, HTTPS/túnel ou deploy. Sem staging, commit ou push. Capturar hashes/cópias e baseline antes de alterações funcionais; executar testes significativos de seleção, bloqueios, concorrência e viewport, lint, build e npm run guard:all; conferir prévia isolada com dados fictícios e auditar arquivos fora do escopo.
