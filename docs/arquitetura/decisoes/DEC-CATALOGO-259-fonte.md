# DEC-CATALOGO-259 — retorno por ícone e montagem presencial

Status: approved_later. Fonte: conversa local de 06/10/2026, após DEC-CATALOGO-258.

## Aprovação verificável

Pedido literal do usuário:

> o voltar para a equipe basta ser um bacck, nao precisa escrever voltar ao sistema. posicione na extremidade esquerda do cabecalho, dentro das proporcoes dos demais em relacao a tela. pode seguir para o proximo passo

O próximo checkpoint é 4.2 no checklist Padronizacao-Gerente-Presencial-e-Publicacao.md: produtos, opções e montagem; preço confirmado, tamanho/volume escolhido e personalizações conforme fonte aprovada. DEC-254 mantém a personalização completa das comandas neste checkpoint. DEC-253 registra a autorização de implementação sequencial conforme DNA do Cardápio. DEC-251 exige preço autoritativo e escolha concreta, sem vender preço pendente como zero.

## Escopo e referências

1. Retorno exclusivo da equipe validada de DEC-258: apenas HeaderSurfaceBackButton no início esquerdo do espaço próprio do cabeçalho, sem legenda visível. Manter nome acessível, toque de 44 px, proporção canônica, marca/horários/ações e cabeçalho público.
2. PDV e adicionar consumo nas comandas reutilizam ProductSheet e PizzaBuilder, imagens aprovadas, marcadores, campos e tokens existentes. Manter todas as escolhas aprovadas: opção, tamanho/volume, composição, adicionais, retiradas por metade, borda e observação. Não criar variantes de montagem ou política de preço.
3. Reutilizar toCheckoutBag e a resolução comercial canônica no servidor. Validar sessão/unidade, disponibilidade da unidade correta e preço confirmado antes de incluir; preço enviado pelo navegador não é autoridade. Guardar snapshot completo aditivo para leitura de consumo/produção sem reescrever históricos antigos. Pedido online mantém Matriz; operação presencial respeita Matriz e Filial. Fontes: bagContracts.ts, bagResolver.ts, presencialUtils.ts, mesas.ts e schema atual.
4. Gravação autenticada, repetição idempotente e auditoria seguem os contratos existentes de sessão/operação. Erro conserva montagem para nova tentativa. Alterações de quantidade conservam escolhas e totais do snapshot. Preparo presencial continua direto no envio; rodadas anteriores não são modificadas.
5. Preços/complementos pendentes continuam indisponíveis para venda e nas observações existentes do gerente. Não aprovar produtos, preços ou adicionais fictícios. Carrinho/revisão completos, financeiro, equipamentos e publicação continuam em seus checkpoints.
6. Ajuda sincronizada continua pendente da escolha de liberação pelo cliente registrada em DEC-258; não inferir resposta neste pedido.

## Preservação

Estado anterior e cópias dos arquivos permitidos em %TEMP%/alvorada-259-before.json e alvorada-259-originals.json. Baseline registrada antes das edições funcionais; arquivos fora do contrato protegidos. Sem staging/commit/push, pedidos de teste na base real ou alteração de configuração comercial.

## Entrega e pontos de controle

1. **Retorno concluído:** CatalogStaffNavigation usa somente HeaderSurfaceBackButton no início esquerdo do espaço próprio da equipe. Sem legenda visível; mantidos nome acessível, toque de 44 px e proporção do controle canônico. Cabeçalho público continua com 65 px; cabeçalho da equipe preserva o espaço próprio de 113 px aprovado em DEC-258. O uso de cn conserva a classe pública base e aplica a altura da equipe sem alterar o layout aprovado.
2. **Produtos e montagem concluídos — 4.2:** OperationalProductPicker compartilhado entre PDV e comandas reutiliza ProductCard/CategoryTab, imagens aprovadas, ProductSheet e PizzaBuilder. A escolha da Lista de preços é conservada. Sem pedido aberto, o PDV solicita a abertura existente antes de adicionar. Montagem simples/duas metades, composição, opção, tamanho/volume, adicionais/retiradas, borda e observação seguem os componentes e regras existentes. Preço pendente nunca vira zero; não foram aprovados novos produtos ou complementos.
3. **Gravação e leitura concluídas:** bagResolver expõe a resolução canônica para a unidade presencial exata, mantendo Matriz para o pedido online. configuredItems.add e mesas.addConfiguredItems validam sessão/perfil/unidade, versão/estado, opções/disponibilidade e preço calculado no servidor. O campo opcional configurationSnapshot conserva escolhas completas em novos itens sem migrar os antigos. Quantidade atualiza o total em centavos. Montagens idênticas acumulam todas as quantidades; observações/opções diferentes ficam separadas e somente a rodada atual pode ser alterada. Histórico/auditoria e produção direta no envio presencial mantidos. Consumo, detalhe e produção usam OrderItemCard e a projeção canônica por metade.
4. **Falha/repetição concluídas:** montagem permanece aberta em erro; controles bloqueiam a repetição durante a gravação. Após resposta perdida, PDV/comanda preservam o mesmo identificador e estado inicial da tentativa, inclusive quando a consulta reativa já mudou. Não duplicam a inclusão. Gravação inválida não deixa lote parcial.
5. **Reutilização e limpeza concluídas:** helpers de detecção/lista de sabores de pizza e projeção de preparo extraídos sem mudar seu conteúdo comercial para catalogPizzaProducts/preparationRecipe. A verificação de detecção no teste contratual passou a ler o helper compartilhado; as mesmas assertivas foram preservadas. getSellableOptions conserva o tipo original da opção sem mudar seu filtro. Nenhuma variante local de montagem, marcador ou card equivalente foi criada.

## Validações e evidências locais

- Testes do fluxo novo: 15 casos de backend em configuredItems.test.ts; 5 de montagem real em OperationalProductPicker.test.tsx; 6 do PDV em priceSelection.test.tsx; 2 de leitura por metade/preço em OperationalItemCard.test.tsx; retorno da equipe e 69 verificações contratuais do Cardápio. Incluem removidos em cada metade chegando à cozinha, soma de montagens iguais no mesmo lote, rodada anterior preservada, preço alterado/pendente, sessão/unidade/perfil, opção desativada, falha preservando montagem e perda de resposta.
- Regressões das áreas relacionadas: bag, preparation, mesas, presencial, presencialPreparation, TablesPanel, PresencialWorkPanel, página Presencial, seleção de cliente no PDV, navegação autenticada e contrato PizzaBuilder. As duas falhas inicialmente identificadas (comparação da ordem das chaves no snapshot e literal do cabeçalho público) foram corrigidas e suas verificações repetidas com sucesso. As limitações do ambiente jsdom foram resolvidas somente nos fixtures dos testes novos.
- npm run build e npm run lint: aprovados. Aviso de pacote principal grande permanece no checkpoint 10.6 existente. Logs finais: %TEMP%/alvorada-259-build-final.log e alvorada-259-lint-final.log. Testes finais: alvorada-259-verified-tests.log, alvorada-259-receipt-tests.log e alvorada-259-batch-final.log, além das regressões registradas em alvorada-259-regression.log e alvorada-259-server-tests.log.
- npm run guard:all: aprovado; contrato/decisões/fontes ativos, baseline/escopo/proteções preservados, staging vazio, copy e primitivas canônicas válidos. Log final: %TEMP%/alvorada-259-guard-final.log.
- Backend atualizado exclusivamente em http://127.0.0.1:3210, com validação de schema e sem remoção de índices. Codegen desativado para preservar os demais arquivos gerados; o arquivo api.d.ts permitido registra o módulo novo. A primeira tentativa exigindo convex/tsconfig.json parou antes da ativação porque esse arquivo não existe no projeto; a atualização local foi repetida com a configuração padrão de checagem, após o build TypeScript aprovado, sem criar um tsconfig fora do contrato. Log: alvorada-259-sync-local-final.log.
- Preservação por comparação antes/depois: 54 tabelas e 571 registros iguais, nenhuma alteração em 1.331 arquivos protegidos, .env.local e configuração local iguais, HEAD/branch preservados e staging vazio. Evidências: alvorada-259-data-before.zip, alvorada-259-data-after.zip, alvorada-259-data-preservation.json e alvorada-259-preservation.json em %TEMP%. Nenhum pedido/sessão de teste criado na base local real; fixtures isolados com convex-test.
- A sessão operacional anteriormente aberta estava expirada no momento da revisão final de navegador. O retorno autorizado foi validado nos testes de navegação/componente; não foi criado login operacional nem contornado o acesso para QA. Não declarar teste físico no celular concluído nesta entrega.

## Continuidade

Próximo checkpoint: **4.3 — carrinho, edição e confirmação**. A apresentação completa/edição da montagem no carrinho do PDV permanece nessa etapa; o snapshot já está conservado no servidor. Ajuda sincronizada continua aguardando a escolha do mecanismo de liberação pelo cliente; financeiro, maquinetas e publicação real seguem seus checkpoints aprovados. Esta entrega atualiza apenas o ambiente local.
