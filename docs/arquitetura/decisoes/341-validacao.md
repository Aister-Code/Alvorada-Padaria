# DEC-CATALOGO-341 — validação dos nove ajustes aprovados

Data: 12/10/2026. Decisões usadas: DEC-CATALOGO-341, DEC-CATALOGO-340, DEC-ERP-336 e DEC-CATALOGO-338. Fonte e autorização: DEC-CATALOGO-341-fonte.md; contrato: .codex/current-task.yaml.

## Implementação numerada

1. A edição operacional usa camada própria em tela cheia, fora da transformação/recorte do modal de origem. Cabeçalho/back canônicos; fechar/voltar preserva o rascunho anterior. A camada acompanha visualViewport e teclado.
2. Quantidade, preço e Salvar alterações usam os controles existentes. Ajuda integrada reutiliza o controle do rodapé e o apoio operacional do ERP; fechar Ajuda devolve foco à origem sem encerrar a ficha.
3. Produtos comuns e pizzas de um/dois sabores compartilham o padrão nos consumidores autorizados de Delivery, Balcão, Mesas, Caixa e PDV. A extração do controle de Ajuda público preserva sua apresentação e ação. Testes cobrem dia/noite, fonte ampliada, superfícies estreitas e teclado.
4. O controle de impressão no topo dos cards elegíveis aparece após o aceite. O servidor autoriza a unidade/função, valida versão e configuração, registra evento/recibo idempotente e devolve apenas a ficha aprovada da revisão atual. O cliente imprime somente depois do ACK. A ficha de produção mantém 80 mm, itens/configurações/observações e identifica quem emitiu. Imprimir não altera versão funcional, responsável, checklist, cestinhas ou estado da conferência; também não renova a ciência/contagem do mesmo assunto administrativo. Duas emissões na mesma versão possuem recibos independentes e replay exato. Registro antigo sem fingerprint suficiente é recusado, sem inventar a configuração original.
5. Pedido aceito usa confirmação verde, com autoria/horário secundários. O aviso de trabalho usa a cor canônica do setor e a mensagem curta “Separação e conferência a assumir”, compartilhada pela chegada/lista/detalhe.
6. Conferência continua sendo tarefa criada no aceite, identificada pelo pedido e modalidade. Não atesta preparo ou expedição.
7. “Encaminhado por” usa remetente e horário originais; não usa o horário da última atualização. Responsável aparece somente quando atribuído. Destinatários, permissões e ciência permanecem.
8. “Assumir e abrir” abre o pedido exato somente após sucesso na atribuição. “Ver conferência” apenas navega. “Informar impedimento” revela o motivo e mantém validação, liberação e retorno existentes. Não há seção Mais ações vazia.
9. Os bloqueios de preparo, conferência, cestinhas e liberação foram preservados. Validação automatizada concluída; ativação e conferência visual local registradas abaixo conforme seu resultado.

## Validação automatizada

412 casos distintos aprovados, sem somar repetições:

- 111 casos da ficha operacional, Ajuda, cabeçalho/rodapé, origem, foco, rascunho e teclado, incluindo dois novos casos reais do rodapé de edição.
- 50 casos de impressão/conferência (17 backend, 26 frontend iniciais e sete adicionais do consumidor específico: seis gates canônicos e um caso da página real Aceitos).
- 90 casos da Central, tarefa/avisos e aceite, incluindo Ciente → imprimir → mesma identidade, ciência e contagem.
- 161 casos dos cards e consumidores de Delivery, Balcão, Mesas, Produção, Cestinhas, Entregas e Caixa.

Um teste antigo da recepção ainda esperava a jornada no card recolhido, comportamento substituído pela DEC-CATALOGO-340. A asserção foi corrigida para conferir ausência no resumo e presença dentro do Histórico expandido; o caso passou sem mudança na UI para acomodar o teste. Três fixtures iniciais da Central foram corrigidas (número de mesa e contagem de configuração pendente), sem alterar regras de produção.

Os seis novos gates de OrderTracking inicialmente não encerravam porque o mock retornava uma página/pedido novos a cada renderização, disparando repetidamente a retenção do card. O mock passou a devolver a mesma página imutável por caso, como uma assinatura Convex estável. A preparação de banco dos testes legados foi preservada uma única vez por execução e ligada aos três describes existentes; os novos gates usam IDs fictícios, sem banco. Os seis passaram e o lint final passou. Nenhuma alteração funcional foi feita para contornar o harness. As sessões de QA travadas foram encerradas; os PIDs antigos foram verificados como inexistentes, sem parar backend/dev server ou outros processos.

Lint dos arquivos afetados aprovado. Tipagem da aplicação e tipagem estrita do backend/runtime/testes afetados aprovadas. `npm run build` aprovado; permanece o aviso de tamanho de bundle e de anotação PURE da dependência Zod. Não houve alteração de dependências.

`npm run guard:all` aprovado antes da ativação local: baseline/escopo, fontes/decisões ativas, copy, arquivos protegidos, staging vazio e primitivos canônicos. Execução final após este registro será gravada em qa341/guard-final.log. O launcher usa o Node/pnpm empacotado com verify-deps-before-run=false, sem instalação ou aprovação de scripts de dependências.

Evidências em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa341: agent-editor-validation.log, agent-editor-footer-label-runtime.log, printing-agent/*341*.json, central-acceptance-tests.json, central-retest.json, central-print-test.json, root-card-tests.json, root-consumers-tests.json, root-reception-recheck.json, types-backend-final.log e build-release.log.

## Conferência visual e limites do preview local

Perfil autorizado Ruth, sem leitura/exposição de credencial. Pedidos #000001 e #000002 somente consultados; nenhuma atribuição, aceite, edição, mensagem, inclusão na sacola ou impressão real executada.

A ficha operacional da pizza abriu integralmente em 390 × 844, no modo dia: x=0, y=0, largura/altura iguais ao viewport, back inteiro e título sem recorte. Tamanho M/6 fatias, Sem orégano, quantidade 1 e observação Teste de celular permaneceram. Abrir Ajuda e fechar com Escape devolveu o foco ao controle e preservou o rascunho; voltar devolveu foco a Editar produto.

A QA real encontrou dois pontos que os primeiros testes não capturavam: feedback do preço de edição usando arranjo horizontal e o consumidor específico OrderHistoryPage sem o slot de impressão. Ambos foram corrigidos e receberam provas focadas. A edição em 390 × 844 e 320 × 640 no modo noite, escala interna normal (fator CSS 1), passou sem rolagem horizontal e sem sobreposição de preço/Ajuda após restaurar o arranjo vertical. A captura ainda revelou o separador “·” numa linha isolada, removido no acabamento final das três fichas; os cinco casos runtime do editor e lint passaram após esse acabamento. A foto da edição noturna registra a etapa anterior ao último ajuste de copy, não substitui a prova final automatizada.

A fila real Aceitos exibiu uma impressora no topo de cada um dos dois cards recolhidos; expandir #000002 manteve uma. Nenhum botão de impressão foi acionado. Produto comum do cardápio público conferido em 390 × 844, modo dia e Texto maior marcado: quantidade, Incluir/preço e Ajuda integrados, sem sobreposição; nenhum item incluído. Evidências: ui-final.json, aceitos-impressora.jpg, editar-pizza-noite-normal.jpg e produto-comum-dia-G.jpg.

Consultas locais apresentaram timeouts intermitentes de 1 segundo em auth/sessions:read, operations/stageConversations:available e catalog/tracking:operatorPendingCount, inclusive antes da ativação desta decisão. Isso provocou telas vazias em parte das tentativas; uma aba temporária permitiu a inspeção dos cards/fichas. Não foi possível completar a matriz visual ao vivo da Central, fonte grande interna e desktop. A validação automatizada desses comportamentos foi mantida; não se declara prova visual completa nem estabilidade de produção. As consultas protegidas não foram alteradas para acomodar a QA.

A aba temporária foi fechada e o viewport removido. Aparência final da aba do usuário confirmada como light, viewport natural 319 × 704. O texto maior público pré-existente foi preservado. A impressão física na Elgin i9 continua dependente de teste no hardware.

## Escopo e preservação

73 arquivos permitidos no contrato. As inclusões de AdministrativeArrivalNotice.tsx/test e OrderTracking.tsx/test foram comprovadas antes de sua edição; os 1410 registros originais da linha de base permanecem idênticos, com ajuste apenas dos metadados do contrato. Não houve recaptura dos arquivos já editados. A QA real identificou o consumidor OrderHistoryPage para as filas específicas de Delivery; seu slot interno compartilha o mesmo controle de impressão já aprovado, complementando Todos.

Credenciais, usuários/PINs, auth, schema, gerados, núcleo de chat e formato independente de comprovante permanecem protegidos. Sem staging, commit, push, instalação de driver ou publicação HTTPS. Nenhuma impressão física ou alteração real de pedido/mensagem/atribuição foi executada na QA.

Backend ativado exclusivamente em http://127.0.0.1:3210, sem codegen, configuração/env ou publicação externa. Cópias antes/depois de banco e storage byte a byte idênticas: 121690 bytes, SHA-256 b4129b8b9eedf807fc612d5e0ffe7dc94b5d9441c119c1764ec57572ac873daf. Consultas administrativas sem sessão foram recusadas. Evidências: qa341/local-activation.json, local-probes.json e preservation-proof.json.
