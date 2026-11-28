# Setor selecionável na confirmação de retorno

Data: 19/10/2026. Decisões: **DEC-CATALOGO-396**, **DEC-CATALOGO-394** e **DEC-CATALOGO-395**. Aprovação e evidências de origem: [DEC-CATALOGO-396-fonte.md](DEC-CATALOGO-396-fonte.md).

## Resultado

A confirmação de retorno por setor mantém o seletor acima do motivo, inclusive quando há um único destino permitido. Uma abertura direta começa sem destino selecionado; motivo preenchido sozinho não habilita Retornar. Escolha explícita anterior no atalho continua identificada na confirmação e pode ser trocada entre os destinos permitidos no mesmo modal. Nenhuma seleção grava.

ReturnDestinationChoices continua sendo o único componente visual desses seletores, com CatalogChoiceMarker canônico, mesmas dimensões, classes e suporte dia/noite. Cozinha, separação dos itens e conferência aparecem; destinos ausentes da disponibilidade autorizada ficam desabilitados, acompanhados da explicação existente Nenhum item disponível para retornar. Não se deduz uma razão mais específica do que a consulta fornece. A descrição está associada por aria-describedby, sem alterar o nome acessível do destino.

O retorno por item também mostra o seletor na própria confirmação e exige selecionar seu setor factual. Esse comando conserva itemKey e não passa a transferir um item para outro setor. Quando há um único item em andamento e nenhum caminho de etapa concluída, o ícone do resumo abre diretamente essa confirmação, evitando uma escolha intermediária redundante. Múltiplos itens e caminhos de etapas concluídas conservam o seletor prévio necessário para identificar o caminho, sem ocultar as alternativas da DEC394.

Os controles compartilhados alcançam os consumidores de OrderActionsMenu e useItemPreparationControls, incluindo cartões, menu, Produção, Delivery, Balcão, Mesas e Encomendas onde esses retornos já estão autorizados. Não se adicionam ações para perfil sem permissão. No item, somente o setor factual fica habilitado; no retorno de etapa, somente os destinos fornecidos pelo backend.

## Preservação

Manter/Retornar, motivo obrigatório mínimo, busy, fechamento, erro, revisão concorrente, idempotência e payloads dos dois comandos continuam existentes. A seleção do destino integra a validação antes do envio; a gerência continua necessária para retornar etapas. A permissão revogada ou revisão alterada bloqueia o envio com o modal aberto. Depois do retorno segue o fluxo Correções → Corrigido → nova conferência da DEC395.

Todo o backend está protegido nesta tarefa, incluindo permissões, bloqueios financeiros, saída, serviço, cancelamento, unidade e sessão. Nenhum schema, índice, dado ou operador real foi alterado. Não há deploy nem codegen. Comunicação externa, notificações reais, HTTPS, domínio, túnel e hospedagem permanecem em espera. O frontend usa o Vite local existente.

## Validações

- A primeira execução dos dois arquivos de controles aprovou **81 testes**. Cobertura nova: único destino em cinco modos operacionais × dia/noite, motivo sem setor, setor sem motivo válido, destino bloqueado com explicação, troca no mesmo modal, Manter sem gravação, reabertura limpa e payload factual por item. A abertura direta para único item recebeu a atualização correspondente e nova execução completa dos controles.
- A regressão ampla executou 352 testes em 15 arquivos: 348 aprovados e quatro timeouts na suíte protegida de retorno por setor. Os 14 outros arquivos passaram, incluindo cartões, itens, Produção, despacho, financeiro, encomendas, conferência, correções e contratos do cardápio. A suíte de retorno por setor foi repetida integralmente, isolada, e aprovou **24/24**, sem aumento de timeout, mudança de asserção ou edição do backend/teste protegido. Os logs preliminares permanecem disponíveis.
- Os quatro casos interrompidos eram criação do ciclo completo, ausência de itens concluídos, revogação após consulta e cancelamento. Na repetição isolada foram aprovados; o resultado preliminar por limite de tempo não foi ocultado nem tratado como sucesso.
- **433 testes aprovados em 17 arquivos no consolidado final**, zero falhas. consolidated-tests.json combina os 14 arquivos aprovados da regressão, os 81 testes finais dos controles após a abertura direta de item único e os 24 testes da execução isolada integral de retorno por setor. Não mistura o resultado preliminar de um arquivo com casos finais individuais.
- Prettier e ESLint dos cinco arquivos TS/TSX alterados: zero erros e zero avisos, lint.json.
- A prévia usou os componentes reais com transporte e dados fictícios. Foi confirmado que motivo sozinho não habilita o comando, seleção e Manter não gravam, e o destino pode ser trocado no mesmo modal. O único item em preparo abriu diretamente sua confirmação e também exigiu escolher seu setor factual. Nenhum retorno real foi enviado.
- Modo dia em 360 px: setor único selecionável com outros destinos bloqueados e explicação. Modo noite em 320 × 740 px e fator de escala 1,08: conteúdo e largura disponível de 302 px, sem rolagem horizontal. Rodapé do retorno por setor até y=453,09 e do retorno por item até y=532,88, ambos dentro da viewport. O mock de aparência da prévia foi ajustado para propagar a escala aos portais, conforme o comportamento do componente real; a escala medida no modal foi 1,08. É simulação de navegador, não teste físico de Android.
- Capturas: setor-unico-dia.png, setores-noite-320-zoom.png e item-unico-noite-320-zoom.png. visual-proof.json contém medições. Abas temporárias fechadas, viewport restaurada e servidor isolado 5196 encerrado após verificar seu processo. Vite e backend existentes permaneceram em execução.
- npm run build aprovado, incluindo TypeScript e Vite. Os avisos existentes de anotações de dependência e tamanho de bundle permanecem no log, sem alteração de configuração para silenciá-los.
- Os módulos atualizados OrderActionsMenu e ReturnDestinationChoices responderam HTTP 200 no Vite local, com a seleção inicial explícita e o bloqueio dos destinos indisponíveis presentes na resposta. Evidência: local-serving-proof.json.
- Auditoria final de hashes, HEAD e staging em scope-proof.json. Fechamento por npm run guard:all, com resultado em guard.log, verificando baseline, contrato, decisões ativas/fontes, escopo, protegidos, staging, copy, catálogo e primitivos canônicos. Arquivos fora dos dez autorizados devem permanecer iguais à captura anterior; nenhum commit ou push é realizado.

## Evidências

C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa396/: source-before.json, before/, status-before.txt, targeted-tests.json/.log, regression-tests.json/.log, returns-isolated.json/.log, final-controls.json/.log, lint.json, build.log, guard.log, scope-proof.json, visual-proof.json e capturas. Baseline capturada antes de alterar produto; preserva as alterações preexistentes. Sem staging, commit ou push.
