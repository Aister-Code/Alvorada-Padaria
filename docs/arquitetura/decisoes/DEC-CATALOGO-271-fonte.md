# DEC-CATALOGO-271 — Rodapé e inventário da antiga aba Mais

Status: approved_later. Fonte: conversa local de 06/10/2026, após DEC-CATALOGO-270.

## Solicitação e esclarecimentos verificáveis

Pedido literal: “ajuste o rodape e confira se todas as opcoes iniciais estao presentes. da lista que estava pendente que eu havia solicitado, falatam quais ainda? liste”. Prints: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-41776b94-306d-4df1-b529-7552d60cdd5a.png (Pedidos/PDV/chevron) e C:/Users/aiste/AppData/Local/Temp/codex-clipboard-e8c9f090-4a1c-4b88-ac20-f833684a27f6.png (Delivery/Histórico).

Esclarecimento apresentado: manter Pedidos/PDV ou mostrar Pedidos/PDV/Produção/Caixa na primeira linha do gerente. Resposta literal: “Mostrar Pedidos, PDV, Produção e Caixa na primeira linha”. Esta autorização substitui apenas a distribuição da primeira linha do gerente descrita em DEC-269; as demais regras de navegação e permissões continuam válidas.

Correção literal posterior: “mesas e conveniencia nao ha necessidade, pois jah estao abrnagidas. quero saber quais opcoes estavam na aba Mais e que foram suprimidas”. Não acrescentar esses atalhos ao gerente. Comparar com a antiga aba Mais, não com a lista geral de módulos.

## Inventário histórico conferido

Fonte física: C:/Users/aiste/AppData/Local/Temp/alvorada-264-before/src/pages/dashboard/page.tsx:263–389, snapshot após DEC-263 e anterior a DEC-264. Primeira linha antiga: Início, PDV, Presencial, Delivery. `secondaryDockActions` preservava os seguintes oito destinos em Mais: Produção, Caixa, Cardápio, Clientes, Estoque, Gestão, Usuários e Centro de Atenção. Esses oito ainda existem no código atual; não houve supressão de destino na troca para a linha horizontal. Separação foi acrescentada em DEC-268.

Mesas, Conveniência e Financeiro existem na lista geral de módulos por perfil, mas não faziam parte daquela aba Mais do gerente. A indicação inicial de restaurá-los partiu de comparação inadequada com essa lista; foi corrigida na conversa antes de qualquer edição funcional. Não adicionar Financeiro nem inventar sua página neste escopo. Os acessos existentes de outros perfis permanecem conforme suas permissões anteriores.

## Contrato autorizado

1. Gerente: Pedidos, PDV, Produção, Caixa na primeira linha, na ordem confirmada, com ícones/nomes e chevron canônico. Seleção laranja/sublinhado e tokens/áreas de toque de DEC-264 preservados. Produção e Caixa conservam seus callbacks e contadores verdadeiros.
2. Segunda linha do gerente: Separação, Cardápio, Clientes, Estoque, Gestão, Usuários, Centro de Atenção. Conservar ordem relativa, rolagem horizontal, fechar ao escolher e Escape/foco existentes. Sem duplicar Produção/Caixa nem acrescentar Mesas, Conveniência ou Financeiro. Agenda continua no cabeçalho; modo/escala no menu de três listras; Lista de preços dentro de Estoque; Delivery/Balcão/Mesas por Pedidos.
3. Demais perfis, unidades, consultas e autorizações existentes preservados. Páginas de tarefa mantêm seus retornos/ações, conforme DEC-263. O print Delivery serve para auditar pendências; não autoriza criar um rodapé global nas telas de tarefa.
4. Atualizar testes existentes de navegação para conferir o inventário histórico completo, a ausência de duplicações e os callbacks dos acessos movidos. Usar OperationalDock e CategoryExpander existentes, sem criar variante local.
5. Conferir itens 1–9 registrados na fonte DEC-269 e atualizar seu estado no checklist: itens 1/2 concluídos; 5.2 concluído em DEC-270 e cestinha em DEC-268, sem presumir pagamentos, acerto ou encerramento integral prontos. Não executar os próximos checkpoints nesta tarefa.
6. Somente nove caminhos do contrato operational-dock-inventory-271. Backend, schema, dados, configurações, módulos/permissões, demais telas e componentes canônicos protegidos. Snapshot prévio por SHA-256 em C:/Users/aiste/AppData/Local/Temp/alvorada-271-before/hashes.json; baseline obrigatório antes de edição funcional. Sem operação comercial de QA, staging, commit, push ou publicação.
7. Validar testes apropriados, lint, build, guard:all e QA mobile real de geometria/navegação. Registrar evidências e pendências sem afirmar conclusão financeira.

## Execução e validação

1. Snapshot anterior de 1.406 arquivos e contrato de nove caminhos preparados; baseline de 736 entradas capturada antes da edição funcional. Decisões ativas 271/269/264/263/270/268 verificadas pelo guard. A correção do usuário sobre Mesas/Conveniência foi incorporada antes de implementar; não houve restauração desses módulos nem de Financeiro.
2. Única mudança funcional: `primaryLabels` do gerente passa a PDV/Produção/Caixa, precedidos pelo Pedidos existente. Os objetos de ação, rotas, consultas e demais perfis permanecem intactos. OperationalDock, seus ícones/nomes, CategoryExpander e estilos canônicos foram reutilizados sem edição. Inventário da antiga aba Mais conferido contra o snapshot após DEC-263; nenhum destino suprimido.
3. Segunda linha do gerente conferida: Separação, Cardápio, Clientes, Estoque, Gestão, Usuários e Centro de Atenção. Produção e Caixa aparecem uma única vez na primeira linha. Agenda no cabeçalho, modo/escala no menu de três listras e Lista de preços dentro de Estoque conservados. A auditoria dos nove itens anteriores está no checklist, com itens 1/2 concluídos e 3–9 parcialmente concluídos ou pendentes conforme fatos disponíveis.
4. QA real na sessão existente de Ruth, 319 × 694 px: documento com 319 px, quatro atalhos iguais de 57,75 × 64 px e espaços de 8 px; chevron de 40 × 44 px. Sem transbordamento horizontal na primeira linha. Segunda linha tem 303 px visíveis, 1.184 px de conteúdo e rola até 881 px por teclado, mostrando integralmente Centro de Atenção. Corpo termina e rodapé começa em 548 px, sem sobreposição. Escape recolhe e restaura foco no expansor com aria-expanded=false. Produção abre sua fila e Caixa abre sua tela existente; retorno a Pedidos conferido, sem ações comerciais. Viewport temporário restaurado.
5. Capturas: C:/Users/aiste/AppData/Local/Temp/alvorada-271-rodape-mobile.png, alvorada-271-rodape-expandido.png e alvorada-271-rodape-ultimo-acesso.png. A primeira mostra os quatro atalhos, o chevron, os quadros e o contador real de Produção. Não foram alterados pedidos para obter as imagens.
6. 51 testes aprovados em quatro arquivos: catalogNavigation.test.tsx, OperationalDock.test.tsx, ManagerSummary.test.tsx e App.catalogNavigation.test.tsx. Cobrem inventário histórico completo/único, callbacks dos acessos movidos, perfis/unidade, ausência de duplicações, expansão/rolagem/foco, permissões/consultas preservadas e retorno. Relatório C:/Users/aiste/AppData/Local/Temp/alvorada-271-tests.json. `npm run lint` e `npm run build` aprovados; build conserva avisos anteriores de tamanho do pacote e anotações de dependências, sem ajustes fora do contrato.
7. Comparação SHA-256: nenhuma alteração fora dos caminhos permitidos; backend, schema, módulos/permissões, componentes canônicos, demais páginas e duas configurações locais intactos. HEAD e staging vazio preservados. Relatório C:/Users/aiste/AppData/Local/Temp/alvorada-271-file-comparison.json. `npm run guard:all` aprovado e repetido no fechamento após registrar as evidências. Sem ativação/deploy de backend, escrita comercial de QA, staging, commit, push ou publicação.

Próximo checkpoint operacional continua 5.3, equipamentos e recebimentos, seguido de 7.1/7.2. O ajuste de menu não conclui operações financeiras, cancelamentos ou atendimento integral.
