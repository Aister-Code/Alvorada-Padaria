# DEC-CATALOGO-396 — Setor selecionável na confirmação de retorno

Status: approved_later. Data: 19/10/2026.

## Aprovação humana

Solicitação com screenshot: “a escolha do setor quando clica para retornar precisa estar disponivel, como vc sugere?”. Evidência original: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-abf52a98-1085-4482-9b1d-7b2e6c055d85.jpg. O modal Retornar #000001? apresenta Setor de destino e o texto fixo Preparo na cozinha acima de Motivo.

Proposta aprovada na conversa: manter escolha no próprio modal, acima do motivo, inclusive com um destino; destinos permitidos selecionáveis e bloqueados com motivo; Retornar habilitado somente após escolher setor e preencher motivo. Preservar Correções → Corrigido → nova conferência.

Aprovação explícita: “Aprovado, implemente a escolha do setor no próprio modal, mesmo com uma única opção, em todos os elegíveis, dia e noite, mantendo motivo obrigatório, permissões, confirmações, autorização gerencial e comunicação externa em espera.”

## Fontes locais verificáveis e alcance

- OrderActionsMenu.tsx: ReturnDialog inicializa automaticamente o único destino e troca ReturnDestinationChoices por um parágrafo quando targets.length === 1. É a condição da foto. Remover essa exceção; abertura direta sem destino escolhido exige seleção explícita. Escolha prévia explícita no atalho pode continuar identificada, mas o seletor permanece na confirmação para trocar entre os destinos permitidos.
- ItemPreparationReturn.tsx: useItemPreparationControls mostra o setor factual como texto na confirmação por item. Usar o mesmo seletor e exigir confirmação do setor permitido antes de gravar. Esse comando só retorna ao setor factual do item, preservando itemKey e fingerprint; não transformar retorno por item em transferência de setor. SummaryPreparationReturn conserva os caminhos de itens em andamento e etapas concluídas da DEC394, inclusive escolha do item quando necessária. Havendo um único item em andamento e nenhum caminho de etapa concluída, abrir diretamente sua confirmação com setor selecionável, concentrando a escolha no próprio modal aprovado.
- ReturnDestinationChoices.tsx: componente canônico existente usa CatalogChoiceMarker e estilos dia/noite. Ampliar esse mesmo componente para exibir destinos bloqueados, sem criar controles equivalentes locais. Rótulos existentes: sectorReturnTargetNames em convex/operations/returnsContracts.ts e Conferência em OrderActionsMenu.tsx. Para ausência de destino usar a explicação já existente em ItemPreparationReturn.tsx: Nenhum item disponível para retornar. Não inventar razão de backend mais específica do que a disponibilidade consultada permite afirmar.
- convex/operations/returns.ts: allowedTargets e apply controlam etapas efetivamente concluídas, financeiro, saída, serviço, cancelamento, unidade, sessão, idempotência e gerência. convex/operations/preparationReturns.ts aplica o destino factual do item. Ambos e todos os demais arquivos de backend ficam protegidos.
- Consumidores compartilhados incluem OrderActionsMenu no cartão/menu, produção e filas operacionais; controles por item em OrderItemsPreview, CatalogWorkPanel e PresencialWorkPanel. Reutilizar o componente garante o padrão onde esses retornos já estão autorizados. Não introduzir controle onde o perfil não tem permissão.

## Preservação e validação

Motivo mínimo e limites existentes, Manter/Retornar, fechamento, busy, erro, revisão concorrente, idempotência, handler/payload de cada comando, autorizações e fluxo da DEC395 permanecem. Nenhuma seleção grava. A indisponibilidade visual não concede destino novo. Comunicação externa em espera; sem deploy, push real, HTTPS, publicação, migração ou edição de pedidos/operadores reais. Frontend servido pelo Vite local existente.

Baseline e hashes antes de alterar produto. Testar ambos temas, único/múltiplos destinos, alteração de escolha, motivo sem setor, setor sem motivo, setor bloqueado, cancelamento, revogação/revisão e payload preservado, além de regressões dos consumidores e backend protegido. Lint, tipos/build, prévia isolada e npm run guard:all; sem staging, commit ou push.
