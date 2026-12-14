# DEC-CATALOGO-278 — período e entregador nas Entregas

Status: approved_later. Fonte: sequência operacional e aprovação humana em 06/10/2026, depois da correção DEC-277.

## Aprovação verificável

Pedido anterior: “delivery tem a etapa de a caminho, entregue, prestar conta, finalizado (seria interessante ter o seletor por periodo e entregador - ficando o nome dele no extremo oposto do titulo)”. O usuário aprovou o checklist e a execução gradual. Fonte local: DEC-269, enumeração dos nove itens; item 4 no checklist `docs/arquitetura/planos/Padronizacao-Gerente-Presencial-e-Publicacao.md` e fechamento de DEC-276 que o mantém como próximo pendente.

Após concluir a correção DEC-277, aprovação literal atual: “otimo. proximo passo implemente”. Escopo comunicado antes da implementação: filtros de período e entregador em Delivery → Entregas, aplicados às listas/contadores de Prontos, A caminho, Entregues, Prestar contas e Finalizados, com nome à direita do título.

## Execução autorizada

1. Reutilizar DispatchPanel/FinanceQueue da central, sem adicionar acesso no rodapé ou alterar navegação dos outros setores. Período e entregador mantidos ao alternar subetapas e retornar de um detalhe; nova seleção reinicia paginação/detalhe para não misturar resultados.
2. Padrão inicial Todos, preservando a visão completa; atalhos Todos/Hoje e intervalo por Data inicial/Data final. Datas inclusivas para o usuário, convertidas no fuso da loja `America/Manaus`, já aprovado em merchandisingUtils. Usar data de envio/abertura do pedido em todas as fases, sem trocar sua referência ao iniciar/entregar/receber. Mostrar esse critério junto do seletor. Fonte: controle de período solicitado e mesma identidade do pedido em DEC-270/274. Esses detalhes de implementação tornam o filtro consistente, sem novas regras comerciais.
3. Proprietário/gerente e atendente já autorizado ao Delivery podem selecionar Todos ou colaborador identificado. Colaboradores inativos com histórico permanecem consultáveis. Entregador conserva apenas sua fila; não recebe lista de colegas nem pode ampliar consultas fabricando filtro. Unidade, perfil, sessão e destino conferidos no servidor em cada leitura, sem mutações ao filtrar.
4. Filtrar no servidor, inclusive contadores e filas financeiras da central; manter cursores válidos/Carregar mais quando uma página intermediária não possui resultados. Prestar contas e Finalizados desta central mostram apenas entregas; Caixa conserva sua consulta geral existente sem esse filtro.
5. Diálogo OperationalDialog, Button, Input e marcador canônico CatalogChoiceMarker/SelectionSquare, tokens de leitura/seção e cores existentes. Aplicar/Cancelar/Limpar conforme copy funcional existente. Nome selecionado em espaço próprio à direita de Entregas; toque de 44px, foco/rolagem e modo escuro preservados. Fontes: WidgetConfigPanel, TerminalPanel, OperationalDialog e DispatchPanel.
6. Preservar todos os pedidos, pagamentos, equipamentos, receitas, histórico, configurações, credenciais e transições; não confirmar operações comerciais para testar a leitura. Backend apenas local após testes e snapshot. Sem staging, commit, push ou publicação online.

## Preservação inicial

Arquivos permitidos, contrato anterior, hashes do worktree e duas configurações locais copiados para `%TEMP%/alvorada-278-before`. Contrato com DEC-278 e bases ativas criado e baseline oficial capturada antes de alterações funcionais.

## Execução e validação

1. Concluído: período Todos/Hoje/intervalo inclusivo e entregador nas cinco subetapas de Entregas. Nome selecionado à direita do título; alternância entre etapas e retorno de detalhes conservam os critérios; nova seleção reinicia os cursores. Data original do pedido no fuso da loja, inclusive após entrega e conferência financeira.
2. Concluído: consultas e contadores usam o mesmo filtro no servidor; páginas intermediárias vazias preservam Carregar mais. Entregadores inativos com histórico continuam consultáveis. Fila do próprio entregador permanece isolada; filtros fabricados não ampliam unidade, perfil ou destinatário. Consulta geral do Caixa preservada sem filtros de Delivery.
3. Concluído: OperationalDialog, Button, Input, CatalogChoiceMarker e CatalogChoiceLabel canônicos. QA ajustou somente alinhamento dos marcadores e contenção dos rótulos acessíveis na navegação horizontal existente. Largura da página igual à viewport em 320 px, sem transbordamento; Aplicar/Cancelar com 44 px e inteiramente visíveis em 320 × 380. Desktop em 1024 × 768 e mobile em 390 × 844 conferidos. Filtros aplicados e mantidos ao selecionar Finalizados, sem confirmar ações comerciais.
4. Validações aprovadas: 66 testes nos quatro arquivos de Dispatch/Finance (servidor e telas), build, lint e tipagem estrita explícita de dispatch.ts/finance.ts. Uma repetição paralela apresentou timeout de inicialização de dois workers, com 37 testes do servidor aprovados; repetição sequencial dos quatro arquivos concluiu os 66 testes sem erros. Logs em `%TEMP%/alvorada-278-{tests,build,lint,backend-types,guards}.log`; timeout original preservado no diretório de evidências.
5. Preservação verificada: snapshot antes/depois da ativação local com 68 tabelas, 543 documentos operacionais e 68 registros de metadados idênticos. Comparação léxica das 16 declarações não destinadas aos filtros confirmou mutações, detalhes, eventos e autorização preservados. Comparação de arquivos não encontrou mudanças fora dos permitidos; 1.430 arquivos protegidos, duas configurações locais, branch, HEAD e staging preservados. Sem cadastro/pedido/pagamento de QA ou publicação online.

Evidências locais: `%TEMP%/alvorada-278-before/data-preservation.json`, `file-preservation.json`, `mutation-preservation.json`, `mobile-filtros-final.png`, `mobile-filtros.png`, `mobile-entregas.png` e `desktop-filtros.png`. Override de viewport restaurado e aba temporária de QA fechada; abas do usuário e previews anteriores preservados.

Decisões usadas: DEC-CATALOGO-278, 269, 270, 274, 273, 229 e 253. Checkpoints 5.1/7.2 e item 4 da conferência atualizados. Próximo pendente: fechamento e liberação completos das comandas no Caixa, preservando pagamento e conclusão do atendimento como fatos separados.
