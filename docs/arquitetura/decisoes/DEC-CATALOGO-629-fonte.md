# DEC-CATALOGO-629 — Central Pendências

## Contraste da seleção aprovado — 18/11/2026

Após o print `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ab49489b-ec78-4875-ab92-1318a346559a.jpg`, foi proposta seleção verde-oliva mais marcada com texto claro, opção inativa transparente com texto escuro, fundo verde claro e laranja reservado ao CTA Aplicar filtros. O usuário aprovou: “implemente”. Continuação da DEC-629.

Ajuste limitado ao estado selecionado de Minhas/Do setor. Reutiliza Button com variante canônica `contextualSelected` definida em `src/components/ui/buttonVariants.ts`, sem alterar a variante contextual usada em outros controles. Preserva fundo, dimensões, filtros, aplicação por rascunho, permissões, ações e vínculos financeiros. Estado selecionado continua indicado por `aria-pressed`. Cópia anterior e linha de base capturadas antes das alterações.

Validação específica: 15 testes dos filtros e da central aprovados. Chrome isolado confirmou seleção e troca de estado em 393 px e tema escuro em 320 px, sem exceções JavaScript ou rolagem horizontal; a opção inativa permanece transparente. Contraste calculado entre texto e fundo selecionado: 7,34:1 no claro e 4,65:1 no escuro; hover escuro ajustado para preservar contraste acima de 4,5:1. Evidências no diretório do Visualize: `pendencias-629-contraste-setor.png`, `pendencias-629-contraste-minhas.png` e `pendencias-629-contraste-escuro-320.png`.

## Filtros organizados aprovados e verificação financeira — 18/11/2026

Após visualizar `C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/pendencias-filtros-organizados.html`, o usuário solicitou: “implemente. verifique se esta conectado e alimentando toda base de dados do plano de contas relacionados”. Continuação aprovada da DEC-629. A verificação financeira usa como referência a DEC-628 já aprovada; alterações de lançamentos e mutações financeiras não fazem parte deste ajuste de filtros.

- Minhas/Do setor compacto, Tipo, Etapa e Período como escolhas principais; Responsáveis, Datas, Contexto e Resultado em grupos recolhidos. Participação aparece ao selecionar colaborador; Resultado em Concluídas. Contexto respeita unidade/setor autorizado e os seletores canônicos existentes.
- Presets Todo o período, Hoje e Últimos 7 dias calculados no fuso America/Manaus; Personalizado mantém De/Até juntos e valida limites. Data da solicitação/última atualização preservada.
- Tipo passa a integrar o mesmo rascunho e a mesma aplicação dos demais filtros. Somente Aplicar filtros publica a seleção. Fechar descarta rascunho; Limpar prepara a seleção padrão para aplicação. Urgências continuam no alerta do cabeçalho, sem controle duplicado.
- Após aplicar, a lista mostra filtros removíveis individualmente e indicador no funil; Minhas/Do setor e unidade/setor permanecem no contexto do cabeçalho. Lista recolhida enquanto o painel de filtros está aberto, como na proposta.
- Preservar opções reais de etapas da consulta canônica, validação de permissão no servidor, contador de abertos, versões e ações nativas. Não copiar dados fictícios da prévia.
- Auditoria do plano de contas limitada a leitura de código, testes isolados e agregados do backend local. Verificar vínculos, duplicação por origem, soma dos centavos e pendências de classificação/destino, sem simular pagamentos reais nem reescrever legado.

Linha de base capturada antes das alterações: 2.872 entradas. Sem staging, commit ou push.

### Auditoria financeira local — somente leitura

- Nove contas ativas: Receitas de vendas, Receita de entrega, Devoluções, Taxas de recebimento, Dinheiro, Sicoob, A receber — Sipag, A receber — Cielo e Banco do Brasil — Conta Pix (009, versão 1). A conta BB cadastrada pelo usuário está disponível na origem.
- Duas vendas financeiras e dois lançamentos contábeis, todos vinculados entre si. Zero chaves de origem duplicadas, diferenças na soma dos centavos, linhas sem classificação ou referências a contas inexistentes nesses lançamentos. Nenhum ajuste de venda ou venda legada `vendas` presente nesta base local.
- Dezesseis registros financeiros e 21 movimentos de recebimento/complemento/devolução anteriores à DEC-628 sem snapshot da conta de destino; sete são Pix. O movimento mais recente é de 13/11/2026. Não é possível presumir Banco do Brasil ou Sicoob para esses pagamentos antigos. Destino bancário e classificação gerencial são dimensões distintas.
- Cinco registros antigos estão marcados como liquidados (`settled`) sem `saleId`: um tem recebimento integralmente devolvido (saldo zero); quatro mantêm saldo positivo de R$ 300,00 no conjunto e pedidos de origem existentes. Precisam de revisão do fechamento histórico antes de qualquer recomposição contábil. Não foram criadas vendas nem lançamentos retroativos.
- Rotas verificadas: `financeHelpers.postOrderSale` grava venda e chama `accountingHelpers.postAccounting`; `finance` registra ajustes/reclassificações no acerto e taxas efetivamente comprovadas; `changes` reclassifica alteração de mesmo valor após venda; `accountingPaymentLinks` preserva snapshots dos destinos explícitos, incluindo Pix. Retorno/conferência sem efeito monetário não cria receita. Abrir, filtrar ou registrar ciência nas Pendências não lança valores.
- Conclusão: há integração para os novos fatos pelos fluxos financeiros canônicos, mas a base histórica não está integralmente regularizada. A auditoria não equivale a conciliação bancária nem comprova entradas em banco. Regularização depende de confirmar os destinos antigos e revisar os quatro fechamentos com saldo positivo.

### Validação dos filtros e dos fluxos relacionados

- TypeScript do projeto aprovado. Vitest consolidado: 180 testes em nove arquivos afetados de filtros/central/fichas e de contabilização, conta de recebimento, financeiro, alterações e cancelamentos. A primeira execução teve uma expectativa de teste que exigia uma propriedade `undefined` já removida corretamente; a expectativa foi corrigida para conferir a ausência da propriedade e os quatro testes desse arquivo passaram na repetição. Nenhuma mudança financeira foi feita para obter aprovação dos testes.
- QA dos componentes reais com dados fictícios em Chrome isolado: painel principal, aplicação de Tipo na consulta existente, filtros removíveis, datas personalizadas, Limpar e temas claro/escuro, em 393 e 320 px. Sem exceções JavaScript ou rolagem horizontal. Capturas `pendencias-629-filtros-real-393.png`, `pendencias-629-filtros-aplicados-real.png`, `pendencias-629-filtros-datas-real-320.png`, `pendencias-629-filtros-real-320.png` e `pendencias-629-filtros-real-escuro.png` no diretório do Visualize. Nenhuma sessão ou movimento real foi utilizado nos testes de interface.
- Tipo mantém seu rascunho até Aplicar filtros, fechar descarta o rascunho, o contador continua consultando os abertos do escopo e a mudança de sessão desmonta filtros/lista. Presets de data respeitam Manaus e as viradas de mês/ano; grupos não alteram autorização.

## Correção de apresentação do histórico — 18/11/2026

Solicitação do usuário: “o historico esta desconfigurado, verifica por favor”. Evidência: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-7a76c438-81f4-42b8-bbb1-06c6d920ed19.jpg`, mostrando códigos como `forwarded`, `assign` e `correction_reported` sem a composição cronológica canônica. Continuação da DEC-629.

Correção limitada à apresentação: reutilizar `ChronologicalHistory`, `HistoryRecord` e `historyTimestamp` de `src/pages/operations/OperationalHistory.tsx`, além de `conferenceActionNames` em `convex/operations/fulfillmentContracts.ts`, já utilizados pela conferência. Agrupar por data, ordenar do mais recente para o mais antigo e separar horário, evento, autor e observação, sem excluir eventos, alterar fatos ou executar mutações. Nomes desconhecidos usam o fallback existente “Registro atualizado”, sem expor código técnico. Histórico administrativo também reutiliza a composição cronológica e preserva os textos de ação já fornecidos pela origem.

Linha de base específica capturada antes das alterações: 2.872 entradas. Somente ficha, teste, contrato e esta evidência no escopo. Sem staging, commit ou push.

Validação do histórico: TypeScript aprovado e 22 testes aprovados em três arquivos (`PendingEntryCard`, `OperationalRequestsFooter` e `OperationalHistory`). O teste de regressão preserva eventos com horários iguais, nomes oficiais, autor, motivo, fallback de evento legado e ausência de gravação ao abrir. Chrome isolado com dados fictícios equivalentes ao print confirmou 11 registros em dois dias, sem códigos técnicos, exceções JavaScript, transbordamento ou rolagem horizontal em 320 e 393 px, nos temas claro/escuro. Evidências no diretório do Visualize: `pendencias-629-historico-393.png`, `pendencias-629-historico-320.png` e `pendencias-629-historico-escuro.png`. Ajuste somente de interface; registros históricos e backend preservados.

## Ajuste tipográfico solicitado — 18/11/2026

Autorização literal do usuário, após aprovar a implementação: “poderia aumentar a fonte, para ficar equivalente as demais fichas?”. Continuação da DEC-629; altera somente a tipografia e o ícone do relógio proporcional ao texto, sem mudar disposição, copy, dados ou permissões.

Referência verificável: `src/pages/catalog/_components/OrderSummaryCard.tsx`, tokens de `internalOrderReadingStyle`, `unifiedHeader` e `readySummary`: leitura principal 17 px, entrelinha 21 px, título 19 px e secundários 13 px. A ficha Pendências reutiliza `catalogReadingTextClassName`, `catalogSectionTitleClassName` e as mesmas variáveis de escala `--catalog-text-scale`, mantendo a preferência de tamanho do usuário. Antes, título de 15 px, informações de 11–12 px e base de 13 px.

Linha de base específica capturada antes do ajuste: 2.872 entradas. Sem staging, commit ou push.

Validação específica da tipografia: 14 testes aprovados em `PendingEntryCard.test.tsx` e `OperationalRequestsFooter.test.tsx`. Chrome isolado confirmou medidas computadas de 19/17/13 px em 320 e 393 px; com escala ampliada 1,08, as mesmas medidas passaram a 20,52/18,36/14,04 px. Sem erros JavaScript, transbordamento da ficha ou rolagem horizontal nos temas claro/escuro. Evidências `pendencias-629-fontes-aguardando.png`, `pendencias-629-fontes-aguardando-320.png` e `pendencias-629-fontes-ampliada-320.png` no diretório do Visualize. O HTTPS do mobile retornou HTTP 200 com certificado validado e fonte atual contendo os novos tokens. Alteração somente de interface; não houve publicação ou mutação do backend.

## Complemento aprovado — organização e resolução por origem

Após verificar o print `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-bf1cd083-4837-4372-b92f-9808e153d46a.jpg`, o usuário aprovou expressamente: “excelente. implemente conforme o visualize”. Trata-se da continuação da DEC-629 já autorizada, sem nova permissão operacional ou financeira.

Fonte visual: `C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/pendencias-guia-resolucao-e-ajustes.html`.

- Reunir correções e conferência do mesmo pedido numa ficha com sequência de preparo, correção e conferência final; preservar cada tarefa, responsável, evidência, estado e autorização nativos. Não concluir etapa por abrir ou marcar ciência.
- Exibir duração em minutos, horas e dias, evitando números como 57265 min; responsável sem repetição do setor.
- Do setor em Delivery não inclui cadastros gerais sem vínculo com a operação; mantê-los acessíveis à gerência nos contextos apropriados. Lista e contador contam os mesmos assuntos agrupados.
- Revisar cadastro abre o controle canônico da pendência/produto na própria ficha. Foto e disponibilidade são salvas na origem e a resolução continua bloqueada enquanto existir condição automática. Não substituir correção por ciência.
- Disponibilidade da Matriz exige escolha explícita, sessão gerencial e verificação de concorrência; reutilizar `productUnitAvailability`, metadados de autoria e editor do produto, sem alterar preços ou dados históricos automaticamente.
- Demais exemplos do guia reutilizam alterações, cancelamentos, devoluções, ciência, Agenda, PIN e recebimento do entregador, com encaminhamento explícito à origem e sem executar ações simuladas ou transferências bancárias.
- Controles de simulação do Visualize nunca entram no aplicativo.

Linha de base deste complemento capturada antes das alterações: 2.870 entradas; cópia anterior preservada em diretório temporário da tarefa. Sem staging, commit ou push.

### Validação do complemento aprovado

- TypeScript do projeto aprovado. Vitest dos fluxos afetados: 247 testes aprovados em 17 arquivos, cobrindo agrupamento, autorização, correção, conferência, devolução, navegação, cadastro e editor de produtos. Não é a execução integral do Vitest do repositório.
- `guard:all` aprovado: linha de base, contrato, decisões, copy, escopo, arquivos protegidos, staging, catálogo e primitivos canônicos.
- Chrome isolado com os componentes reais e dados fictícios: preparo aguardando, correção disponível, checklist, conferência final e revisão cadastral, em 393 e 320 px e temas claro/escuro. Sem exceções JavaScript ou rolagem horizontal. Não foram alterados pedidos ou produtos reais para testar.
- Evidências finais no diretório do Visualize: `pendencias-629-ajustes-aguardando.png`, `pendencias-629-ajustes-correcao.png`, `pendencias-629-ajustes-checklist.png`, `pendencias-629-ajustes-conferencia-final.png`, `pendencias-629-ajustes-cadastro.png`, `pendencias-629-ajustes-cadastro-320.png` e `pendencias-629-ajustes-cadastro-escuro.png`.
- Revisão cadastral exige escolha explícita da disponibilidade. Foto e disponibilidade usam a mutação canônica com versão do produto e fingerprint da configuração; falha de gravação não conclui a pendência. A recomendação da foto da água com gás segue a condição automática específica existente, sem substituir pela foto sem gás.
- Correções e conferência compartilham uma ficha e contador, preservando identidades, evidências e ações nativas. A conferência não é oferecida antes da correção. Agregação não concede novas permissões.
- A verificação física no Redmi permanece com o usuário, pelo atalho habitual.
- Complemento publicado no backend local 3210 por cópia temporária isolada em 18/11/2026. Raiz HTTPS, proxy Convex e fontes atuais da central/revisão cadastral responderam HTTP 200 com certificado validado em `https://padaria.local:5173/`. Consultas sem sessão foram recusadas; nenhuma gravação de negócio foi usada nessa checagem. TypeScript repetido após os ajustes visuais também aprovado.

## Autorização verificável

Em 18/11/2026, nesta conversa, o usuário respondeu: “Autorizo a DEC-CATALOGO-629 nesse escopo”. A pergunta autorizada especifica atualizar o contrato e implementar a central Pendências exatamente como no Visualize aprovado, com Minhas/Do setor, quem precisa agir, resolução na própria ficha, permissões atuais e atualização do mobile.

## Referência visual aprovada

`C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/pendencias-minhas-setor-acao.html`

- Cabeçalho único com Home, Pendências, contexto de unidade/setor/visão, funil e sino com total aberto no escopo.
- Em aberto, Concluídas e Todas imediatamente abaixo. Urgências por ícone de alerta, com pulso respeitando movimento reduzido.
- Minhas e Do setor nos filtros, sem ampliar o acesso do colaborador.
- Fichas compactas com pedido/cliente, ação solicitada, motivo e quem precisa agir. Expansão na ficha para evidências e rastreabilidade.
- Resolução e confirmação na própria ficha. Conferência explícita dos itens antes de confirmar. Ler, expandir ou filtrar não resolve pendências.
- Reutilizar os controles canônicos de alterações, correções, cancelamento e devolução, suas versões, fingerprints, idempotência e permissões. Preservar os vínculos financeiros da DEC-628.

## Evidência técnica de partida

`convex/administration/central.ts`, funções `entries`, `requestTracking` e `requestTrackingSignals`: as correções embutidas em `orderConferences` aparecem na projeção central, mas não na consulta paginada antiga de tarefas. Isso explica o agregado de pedido sem ficha no sino.

`OrderCorrectionActions.tsx`, `OrderCorrectionTasks.tsx`, `OrderAuthorizationReview.tsx`, `OrderChanges.tsx` e `DeliveryRefundControl.tsx` são as fontes das ações e validações existentes. Nenhuma nova permissão de mutação é concedida pela central.

## Validação

- Projeção única `central.pendingQueue` para contador e fichas, incluindo correções embutidas em conferências e evidências, sem gravar ciência durante consultas.
- O contador representa abertos no escopo Minhas/Do setor; situação, urgência e tipo filtram a lista sem trocar a fonte do contador. A visão do setor é validada no servidor.
- Ações reutilizam mutações originais. O modo inline mantém versões, fingerprints, idempotência, motivos, checklists e seleção de conta Pix. Concluir correção inline mantém a central aberta.
- Escopo ampliado durante a execução somente para o componente canônico de conferência e testes afetados do cabeçalho, App e Recebidos. As 2.865 entradas originais da linha de base foram preservadas; não houve captura de alterações funcionais como estado anterior.
- TypeScript do projeto passou. Bateria principal: 248 testes em 13 arquivos; checagens adicionais cobrem navegação, troca de sessão e central inline. Dois timeouts sob carga em Recebidos foram repetidos isoladamente com limite de 15 s: 44/44 passaram, sem alterar configuração de produção.
- QA com componentes reais e dados fictícios em Chrome isolado: 393 e 320 px, ficha recolhida, expandida e checklist, modos claro/escuro, sem exceções JavaScript nem rolagem horizontal. Nenhuma sessão ou pedido real foi usado no QA.
- Evidências visuais locais: `C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/pendencias-629-recolhida.png`, `pendencias-629-expandida.png`, `pendencias-629-conferencia.png`, `pendencias-629-320.png` e `pendencias-629-escuro.png` no mesmo diretório.
- Guardas de baseline, decisões, cópia, escopo, arquivos protegidos, staging, catálogo e primitivos passaram antes da atualização local. Sem commit, staging ou push.

## Atualização local concluída — 18/11/2026

- Backend local 3210 atualizado com sucesso pela cópia isolada da DEC629, sem alterar o ambiente raiz. Vite continua servindo a interface atual em HTTPS.
- `https://padaria.local:5173/`, proxy `/__convex/version` e fonte da central retornaram HTTP 200 com certificado TLS validado. O nome local está anunciado em 192.168.1.61.
- Minhas também inclui o retorno enviado pelo próprio colaborador, sem lhe conceder autorização de correção ou de gerência; teste no backend passou.
- Validações concluídas por arquivo: 325 testes em 16 arquivos afetados, incluindo navegação e Recebidos, TypeScript e guard:all. Trata-se dos testes dos fluxos alterados, não de execução integral de todo o Vitest do repositório.
- A validação visual usou dados fictícios e componentes reais. A conferência no aparelho físico Redmi será feita pelo usuário pelo atalho habitual e o sininho Pendências.

## Complemento aprovado — Conferência de correção enxuta

O usuário aprovou a proposta com “gostei, implemente conforme o Visualize e atualize o mobile pra eu conferir no Redmi pelo mesmo atalho.” A referência é `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/pendencias-conferencia-enxuta.html`.

- Em Pendências, a etapa de conferir a correção tem um título, o contexto do pedido e o checklist com as personalizações da DEC-CATALOGO-539. A composição original pode ser aberta pelo controle do próprio item.
- O rodapé oferece Fechar ação e Finalizar correção. Finalizar exige a marcação do item e usa a validação canônica. Fechar retorna à ficha recolhida. A situação da conferência final aparece em uma linha quando a etapa faz parte da ficha.
- Detalhes da pendência reúne os dados do registro, anexos e histórico. A ação Autorizar colaborador fica nos três pontos para os perfis com permissão, usando o fluxo de autorização deste pedido.
- O Visualize aprovado inicia com o checklist visível para quem pode conferir. A ficha recolhida aparece após Fechar ação. Detalhes da pendência usa uma linha compacta com a contagem de anexos ao lado do título e reúne a identificação do pedido e os dados do registro. A abertura inicial deixa o item desmarcado e exige a finalização explícita.
