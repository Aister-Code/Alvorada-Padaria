# DEC-CATALOGO-417 — Mapa e primeira análise de telas

Data: 21/10/2026. Decisões usadas: DEC-CATALOGO-417, DEC-CATALOGO-414, DEC-CATALOGO-413, DEC-CATALOGO-412, DEC-CATALOGO-397, DEC-CATALOGO-395 e DEC-CATALOGO-389.

## Entrega documental

- docs/arquitetura/jornada-do-pedido/00-mapa-e-checklist.md: caminho principal e alternativas, canais de entrada, numeração estável, inventário das etapas, matriz de estados/perfis e fila de validação.
- docs/arquitetura/jornada-do-pedido/01-entrada-atendimento.md: situação atual, confusões constatadas ou riscos identificados e propostas para 26 famílias de superfícies de Entrada/Atendimento, além de 00.01–00.03 (avisos). Fontes locais vinculadas e quadro de aprovação ainda pendente.
- Referência visual do usuário copiada sem edição para fontes/00-01-pendencias.jpg. SHA-256 idêntico ao original: 3825f762515793ed5156f919eceb38e2a60d492a3d54ae8afe8b85ecccb2801d.

O inventário tem **103 pontos/famílias**, distribuídos em 00 (14), 01 (26), 02 (9), 03 (10), 04 (8), 05 (11), 06 (8), 07 (11) e 08 (6). Isso não representa 103 telas visuais já verificadas. As etapas posteriores estão inventariadas; a análise detalhada começa por Entrada/Atendimento e pelos avisos observados. Variações de estado, perfil, origem, tema, teclado e grade/lista permanecem vinculadas ao mesmo ID; subestados específicos serão discriminados ao revisar a família correspondente.

## Diagnóstico 00.02 Ciente

O relato adicional do usuário e o print confirmam a mensagem de falha. Leitura do código confirmou a incompatibilidade:

1. AdministrativeArrivalNotice apresenta o botão de ciência no item source correction e chama confirm(entry).
2. confirm chama api.administration.central.acknowledgeNotification com key/fingerprint.
3. acknowledgeNotification rejeita expressamente entry.source === correction e orienta abrir a correção.
4. O catch da interface transforma essa rejeição em erro genérico de ciência, sugerindo repetir uma ação não admitida nesse tipo de aviso.

Diagnóstico baseado na ligação explícita dos componentes/contrato. Nenhuma mutação real foi chamada para reproduzir a falha. Proposta registrada como pendente: retirar Ciente da correção, manter Abrir correção e preservar o bloqueio do servidor e as ações de ciência permitidas para outros avisos. Nenhuma correção foi implementada.

As duas entradas do print são fatos de notificação relacionados ao mesmo pedido; não foi presumido que sejam duplicatas descartáveis. A proposta de agrupamento preserva diferenças e exige relação verificável.

## Verificações

- Verificação documental automatizada: 103 IDs sem duplicação no inventário, todos os 26 IDs de Entrada com descrição, nenhum link local quebrado e screenshot idêntico ao original.
- Prettier dos novos documentos de mapa e fonte: executado; estrutura Markdown e Mermaid preservadas.
- npm run guard:all e comparação de escopo executados no fechamento: somente arquivos documentais/contrato permitidos, protegidos preservados, staging vazio, branch/HEAD inalterados.
- Não foram adicionados ou executados testes de produto, builds ou ativações: a tarefa alterou apenas documentação/contrato. Não houve automação de tela, acesso operacional ao banco, alteração de pedido/usuário/permissão, captura de mídia ou comunicação externa.

Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa417: before.json, cópias before/, map-proof.json, format.log, guard.log e scope-proof.json. Contrato e baseline atualizados antes dos arquivos da auditoria. Alterações anteriores preservadas; sem staging, commit ou push.

## Próximo checkpoint

**01.01 Lista Recebidos**, com os avisos transversais **00.01/00.02/00.03** documentados para validação individual. Nenhuma proposta recebeu aprovação humana específica nesta tarefa. O pedido do usuário aprovou a construção do mapa e exigiu validação de cada tela antes de implementar.
