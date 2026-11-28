# DEC-CATALOGO-258 — abertura do PDV e retorno da equipe

Status: approved_later. Fonte: conversa local de 06/10/2026, após DEC-CATALOGO-257.

## Aprovação verificável

O próximo bloco comunicado foi o checkpoint 4.1, aplicando 2.1–2.6 ao novo pedido e seleção de cliente: cabeçalho/cards/textos, cliente 0001 Consumidor final e regras de CPF, campos/seletores, rodapé e avisos. O usuário respondeu:

> implemente, e insira um back no cardapio dos atendentes e gerentes, assim pode transitar entre os ambientes de sistema quando fornecessario, lembrando que os autorizados podem finalizar pedidos simultaneamente com o cliente, em caso de ajuda (creio que jah esteja previsto no que construimos anteriomente).

Ao esclarecer a ajuda, respondeu:

> se o cliente pedir ajuda, sincronizada, mas se for comecar do zero pelo pdv

## Escopo aprovado

1. Padronizar a abertura do PDV, Novo pedido, busca/seleção de cliente e cadastro aberto por essa seleção. Preservar modalidades/origens, unidade, consultas reais, código 0001, CPF/autorização, endereços, conflitos, histórico e idempotência de abertura/gravação. Fontes: checklist 4.1 e 2.1–2.6; convex/clients/manage.ts; componentes atuais NovoPedidoModal, CustomerPicker e CustomerEditor.
2. Reutilizar OperationalPageHeader, OperationalDialog, Button, CatalogContactFieldLabel/campo, CatalogChoiceMarker e tokens do Cardápio, com foco, Escape, sobreposição, rolagem e rodapé acessível ao teclado. Fontes: DEC-256/257 e componentes canônicos citados no contrato. Não criar nova variante visual de seletor.
3. Retorno do Cardápio ao sistema somente para sessão validada de atendente/gerente. Reutilizar o chevron canônico; espaço próprio no cabeçalho da equipe evita comprimir marca/horário/ações no celular. O Cardápio público conserva o cabeçalho anterior. A volta não encerra sessão nem apaga dados do cliente. Fonte: pedido literal, App.tsx, OperatorSessionProvider e HeaderSurfaceBackButton.
4. Operação assistida sincronizada: requisito confirmado, porém o código atual só permite envio pelo dono do contexto do cliente; não há compartilhamento da sacola com operador. Não afirmar que já funciona, não reutilizar credencial de cliente nem ligar sacolas pelo telefone. O mecanismo de liberação pelo cliente foi perguntado nesta conversa e aguarda definição; depois terá contrato próprio. Não transformar nova abertura no PDV em duplicata de pedido do cliente.
5. Produtos/montagem, carrinho/revisão, pagamentos e demais setores seguem 4.2/4.3/7.1 e seus checkpoints. Backend, schema, dados existentes, configurações comerciais e decisões anteriores protegidos nesta entrega.

## Preservação e validação

Contrato pdv-client-and-staff-return-258; estado anterior em %TEMP%/alvorada-pdv258-before.json e baseline capturada antes das edições funcionais. Sem staging/commit/push, mutações de QA ou publicação. Testes de cadastro em banco/transportes isolados; registrar resultados e limitações ao concluir.

## Entrega e evidências — 06/10/2026

1. Checkpoint 4.1 padronizado: cabeçalho oliva do PDV e Novo pedido; diálogo canônico com seletores rotulados, campos e rodapé próprios; cliente real com código, nome, telefone e estado acessível; atalho 0001 único, sem repetir a opção na lista. Busca/paginação e restrição de Consumidor final no Delivery preservadas. Produtos/opções/montagem e carrinho não foram evoluídos nesta entrega: seguem 4.2/4.3.
2. Novo cliente/edição reutilizam OperationalDialog, campo e leitura do Cardápio. Sobreposição/foco/Escape, corpo rolável e footer de Salvar fora do formulário rolável. Durante gravação, ações/fechamento e campos bloqueados; falha conserva dados e chave de repetição; sucesso real mostra Dados salvos!. Atualização de outra aba conserva edição/versão local até o colaborador escolher Usar dados atuais. Backend de CPF, autorização, endereço e auditoria preservado.
3. Cardápio em /cardapio e alias /catalogo oferece retorno para atendente/gerente com sessão validada. Chevron canônico e espaço próprio no cabeçalho da equipe; marca, estado, compartilhar, instalar e cliente mantidos. Sem sessão validada, o cabeçalho público anterior é conservado. QA confirmou retorno a / mantendo o gerente logado e volta ao Cardápio.
4. Validação cumulativa: 150 testes em 12 arquivos, incluindo 18 novos casos; 31 na primeira rodada, 118 na regressão de PDV/clientes/checkout/envio/navegação e repetição dos três arquivos finais com 10 casos, incluindo um novo caso de visualViewport reduzida para teclado. Build TypeScript/Vite e lint completos aprovados, com revisão de lint das edições finais. O build detectou campos incompletos nas novas fixtures tipadas; corrigidos para o contrato real, sem alterar código de domínio ou usar casts para ocultar o erro. Aviso preexistente de bundle grande mantido. Logs: %TEMP%/alvorada-pdv258-tests.log, alvorada-pdv258-regression.log, alvorada-pdv258-retest.log, alvorada-pdv258-build-final.log e alvorada-pdv258-lint.log. Guard completo exigido ao concluir; log alvorada-pdv258-guard-final.log.
5. Escopo ampliado somente para atualizar o seletor de Novo Atendimento para Novo pedido no teste preexistente priceSelection.test.tsx. Antes da ampliação, guard:all aprovado; baseline inicial guardada em %TEMP%/alvorada-pdv258-initial-baseline.json, contrato atualizado e nova baseline capturada. Comparação adicional com o estado anterior à tarefa confirmou ausência de alterações fora do allowed_files, HEAD/branch iguais e 1.337 arquivos protegidos. Evidência: alvorada-pdv258-preservation.json. Nenhum staging/commit/push, alteração de backend/schema ou deploy.
6. QA na sessão existente: abrir Novo pedido, Novo cliente, sobreposição, footer, cancelar cadastro, devolver foco a Novo cliente, cancelar abertura e voltar à central, sem salvar cliente ou abrir pedido de teste na base. Screenshot: C:/Users/aiste/AppData/Local/Temp/alvorada-pdv258-cliente.png. Retorno no Cardápio: alvorada-pdv258-retorno.png, conferido em viewport DOM 1280 × 800 com largura de cabeçalho 448 e toque de retorno 44 px, sem overflow. A simulação de teclado foi feita no teste isolado, sem alegar validação em celular físico. Portas 5173/5174 devolvem HTTP 200 com o novo componente.
7. Ajuda sincronizada ainda não implementada. O requisito de mesma sacola quando o cliente pede ajuda foi confirmado; foi solicitada a escolha entre código temporário informado ao atendente e solicitação na fila do Delivery. A resposta não estava disponível na conclusão deste checkpoint; não inferir compartilhamento, não expor credencial do cliente nem afirmar finalização simultânea pronta. Novo pedido do zero continua no PDV.
