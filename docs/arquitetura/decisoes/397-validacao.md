# Responsável pela correção independente da etapa anterior

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-397**, **DEC-CATALOGO-386**, **DEC-CATALOGO-395** e **DEC-CATALOGO-396**. Aprovação e evidências: [DEC-CATALOGO-397-fonte.md](DEC-CATALOGO-397-fonte.md).

## Resultado

O modal permite encaminhar o problema para Cozinha, Separação dos itens ou Conferência/embalo mesmo quando o pedido não passou pelo setor. A disponibilidade para encaminhar correção fica separada da disponibilidade de uma etapa física anterior. Os bloqueios gerais próprios de cada comando continuam aplicados; escolher responsável não remove fatos financeiros, saída, serviço, cancelamento, unidade ou sessão.

No pedido com vários itens, o campo existente Item com problema identifica o item afetado. Um único item é identificado automaticamente, mantendo explícita a escolha do setor. O campo Retornar etapa de preparo? identifica o setor original e permite separar a correção do reinício do trabalho. Sem etapa física elegível, a interface informa correção sem retorno de etapa. Itens em andamento conservam o reinício já autorizado pela gerência, inclusive pelo ícone do pedido. O campo responsável não muda o roteiro do produto.

O ícone do cartão usa a própria confirmação com os dados do fluxo novo. O caminho legado por item permanece como fallback onde os bloqueios específicos do comando público de pedido não permitem esse caminho, preservando os controles já autorizados. Argumentos novos são opcionais e só entram na assinatura da operação quando presentes, mantendo repetição de comandos antigos. Destino, item, posto e retorno escolhido passam a distinguir operações novas.

Ao escolher Cozinha sem posto original compatível, o modal exige um dos postos existentes do setor. Separação dos itens usa o posto separacao; Conferência/embalo conserva o acesso de separação. A pendência passa a validar o posto de destino, mantendo as funções, unidades, sessões e atribuições atuais dos colaboradores. A lista de itens do seletor gerencial não é projetada para leitores que não podem executar o retorno.

## Autorização, Corrigido e nova conferência

O registro do problema pelo conferidor mantém a autorização atual de destinatário da conferência. Quando requer retorno, somente a gerência autoriza reabrir a etapa original do item; a correção continua endereçada ao setor/posto escolhido. A confirmação gerencial mostra separadamente o responsável e a etapa física. Conferência/embalo também pode aguardar essa autorização quando o problema exige retrabalho anterior.

Quando a própria gerência executa o ícone, a confirmação já registra a autorização do retorno físico efetivamente realizado. Um encaminhamento sem reabrir etapa cria a pendência e mantém intactos os estados de preparo. Havendo retorno, apenas o item selecionado é reiniciado. Comandos legados sem seleção de item conservam seu escopo anterior de setor.

O operador autorizado do destino recebe a pendência em Correções e confirma Corrigido depois que o preparo exigido está concluído. Isso não confirma nem libera o pedido. Nova conferência pelo responsável autorizado ou gerência continua obrigatória antes da ação própria de entrega, retirada ou mesa. Questões de itens fora da revisão atual continuam sob avaliação gerencial. Histórico, revisão concorrente, invalidação de provas anteriores e idempotência foram preservados.

## Interface compartilhada

ReturnDestinationChoices é reutilizado no retorno do pedido, no retorno por item e no registro de problema da conferência. Mantém CatalogChoiceMarker, classes dia/noite e os campos existentes de seleção, Posto e Retornar etapa de preparo?. Nenhum controle equivalente local foi criado. Motivo obrigatório, Manter/Retornar e confirmações existentes foram mantidos. A mensagem de sucesso diferencia o encaminhamento sem retorno físico usando Problema encaminhado ao setor.

## Validações

- A execução inicial do backend aprovou 65 testes em três arquivos. Os novos casos cobriram cozinha → separação/embalo sem passagem anterior, separação → cozinha com posto obrigatório, recusa de posto inválido com rollback, leitura/Corrigido restritos ao posto de destino, autorização gerencial da etapa original, preservação de outros itens, repetição/conflito e mesa sem mudar itens/comanda.
- A execução inicial de interface aprovou 114 testes em quatro arquivos. Casos novos verificaram os dois temas, escolha de responsável independente, posto obrigatório, motivo, distinção do retorno físico e confirmação gerencial com responsável/etapa diferentes.
- A abertura direta do cartão para o fluxo novo, o reinício de item em andamento pelo comando do pedido e a restrição dos itens gerenciais a leitores autorizados receberam verificação adicional. Conferência/embalo com retorno de preparo também ganhou um caso completo de autorização e Corrigido posterior ao novo preparo.
- Na regressão ampliada, 325 testes passaram e um teste de CatalogWorkPanel atingiu o limite de cinco segundos. A suíte completa recebe repetição isolada nas verificações finais, sem alterar seu código, asserções ou timeout. O log preliminar é preservado.
- **508 testes aprovados em 20 arquivos no consolidado final**, zero falhas. consolidated-tests.json combina dois arquivos aprovados de backend-tests.json, dois de frontend-tests.json, 12 de regression-tests.json e os quatro arquivos completos de final-tests.json. A suíte de Produção que havia atingido o limite passou integralmente na execução final. Os arquivos substituídos foram excluídos por inteiro das execuções preliminares, sem misturar resultados parciais de casos.
- A suíte de retorno por setor inicializa seus módulos reais em beforeAll, como a suíte de retorno por item; cada caso conserva banco e sessões isolados, funções reais e asserções de comportamento. Nenhum timeout foi aumentado, teste desabilitado ou asserção enfraquecida.
- Prettier e ESLint dos 15 arquivos TS/TSX alterados: zero erros e zero avisos. Checagem adicional dos três testes de backend aprovada, seguida de npm run build aprovado com TypeScript e Vite. Permanecem os avisos existentes de anotações de dependência e tamanho do bundle, sem alteração de configuração para silenciá-los.
- Prévia isolada com os componentes reais: setor diferente do preparo → aviso Correções · 1 no posto de destino → confirmação Correção concluída? → Corrigido por operador do destino → Aguardando nova conferência. A gerência vê Pedido reconferido; não houve liberação automática. O cenário de Cozinha sem origem compatível exigiu o Posto antes de habilitar a confirmação.
- Capturas dia em 360 px e noite em 320 × 740 px, com escala medida 1,08. O modal noturno mediu 302 px de largura e 302 px de conteúdo, sem rolagem horizontal; os três destinos estavam habilitados e o rodapé terminava em y=633,09, dentro da viewport. visual-proof.json registra as medidas e o cenário fictício. É simulação de navegador, não teste físico de Android.
- Capturas: setor-responsavel-dia.png, correcoes-destino-dia.png, aguardando-nova-conferencia-dia.png e posto-responsavel-noite-320-zoom.png. A aba temporária foi fechada, a viewport restaurada e o servidor isolado 5197 encerrado após confirmar seu processo. Nenhum pedido real foi usado na prévia.
- OrderActionsMenu e ReturnDestinationChoices responderam HTTP 200 no Vite local, com seleção de item, escolha de retorno físico e controle de posto presentes na resposta. Evidência: local-serving-proof.json.

## Ativação e fechamento

Backup SQLite consistente de **96.305.152 bytes**, integridade ok. Dry run e ativação concluídos com exit 0 exclusivamente em http://127.0.0.1:3210, sem codegen, alteração de schema/índice ou dos arquivos privados/gerados comparados. O arquivo temporário com credencial foi removido. A comparação após a ativação confirmou os **14 operadores e 51 documentos de negócio inalterados**, com integridade ok. Backup e provas privadas permanecem fora do repositório, sem anexar dados reais ao relatório.

Evidências locais em activation397/: backup-proof.json, dry-run-proof.json/.log, activation-proof.json/.log e data-proof.json. Auditoria final de hashes, HEAD e staging em qa397/scope-proof.json. Fechamento por npm run guard:all, com resultado em guard.log: baseline, contrato, decisões/fontes, escopo, protegidos, staging, copy, catálogo e primitivos canônicos. Somente os arquivos autorizados podem diferir da captura anterior.

## Preservação

Nenhum schema/índice novo, codegen, alteração de atribuição ou credencial de operador. Comunicação externa, push real, HTTPS, domínio, túnel e hospedagem permanecem em espera. A prévia usa transporte e dados fictícios; nenhum pedido real é alterado para QA. Ativação exclusivamente local após backup consistente e dry run, seguida da comparação de integridade, operadores e documentos de negócio.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa397/ e activation397/. source-before.json, before/ e status-before.txt preservam o estado anterior; .codex/worktree-baseline.json foi capturado antes de editar produto. Sem staging, commit ou push.
