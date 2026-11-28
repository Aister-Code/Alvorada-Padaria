# Entrada e Atendimento

Etapa **01** do [mapa do pedido](00-mapa-e-checklist.md). Análise iniciada em 21/10/2026, DEC-CATALOGO-417. **01.01 e 00.01–00.03 validados em DEC-CATALOGO-418; 01.02 em DEC-CATALOGO-419; 01.03 e implementação do lote autorizados em DEC-CATALOGO-420. O lote está implementado e verificado para observação no mobile; aceite do resultado pendente. Próximo checkpoint de revisão: 01.04.**

O objetivo desta etapa é reconhecer um pedido, revisar o necessário e registrar seu aceite ou sua criação com um destino claro. A pessoa deve conseguir responder: qual pedido é este, o que preciso verificar, qual ação posso executar e onde o pedido ficará depois.

## Situação auditada antes da implementação DEC-CATALOGO-420

Os trechos de situação observada e as tabelas a seguir preservam o diagnóstico anterior ao lote. A seção de implementação ao final registra o comportamento novo.

O pedido do catálogo chega à fila Recebidos dentro da página chamada Delivery. O mesmo cabeçalho permite consultar Em preparo, Prontos, Entrega, Concluídos, Separação, Todos e Histórico. Para o perfil de entregador, App.tsx escolhe outra página operacional sob o mesmo nome Delivery. Isso está confirmado pelo código; a compreensão desses nomes por cada perfil ainda precisa ser validada no aparelho. Fontes S01 e S02.

No catálogo, Aceitar cria a ordem operacional, registra o aceite e as rotas por item e inicializa a conferência. Não registra preparo concluído, recebimento por entregador nem pagamento. Pedido manual tem outro início: Abrir pedido → selecionar itens → sacola → Revisar pedido → Confirmar pedido. Mesas e encomendas acrescentam condições próprias. Fontes S03, S05, S08 e S09.

As constatações de código descrevem caminhos e condições disponíveis. Apenas o aviso enviado pelo usuário tem confirmação visual neste capítulo; os riscos de hierarquia e navegação nas demais telas estão identificados como hipóteses a validar.

## Avisos que interferem na etapa

### 00.01 Pendências para sua atenção

**Situação observada.** O print apresenta duas entradas para o #000002: Correção · Pizza M - Calabresa e Impedimento na conferência. Há repetição de setor/posto, Ciente e um botão de abertura em cada entrada. O painel ocupa quase todo o espaço de trabalho no celular. A implementação atual exibe esse aviso global para gerência na rota `/`; ele não é exclusivo da fila Entrega. Fontes V01, S10 e S11.

**Pontos confusos constatados.** O usuário precisa interpretar se existem dois problemas ou duas informações sobre o mesmo problema. Os textos não tornam evidente qual ação operacional está disponível agora. O contador indica duas entradas de notificação; não comprova dois pedidos nem dois defeitos distintos. A relação entre as entradas precisa ser preservada, não apagada por deduplicação presumida.

**Proposta validada — DEC-CATALOGO-418, implementação autorizada em DEC-CATALOGO-420.** Apresentar um resumo compacto com contagem separada de pedidos e atualizações e identificar avisos de outras etapas. Ao expandir, usar o pedido como referência principal e reunir as entradas relacionadas em um contexto: situação atual, motivo, setor responsável e próximo passo permitido. Distinguir informação recebida de pendência que exige atuação. A ação principal deve abrir o tratamento do pedido; respostas anteriores podem ficar nos detalhes/histórico desse contexto. Não eliminar fatos diferentes nem ocultar uma pendência apenas porque outra foi lida. Um bloqueio operacional também deve aparecer junto ao pedido afetado.

**Critério de validação.** Ao olhar o aviso, identificar em poucos segundos qual pedido precisa de ação, quem atua e onde continuar. A contagem precisa deixar claro o que está contando. Quando o usuário não puder executar o próximo passo, o aviso deve indicar essa condição usando o estado factual disponível ao seu perfil.

Referência recebida do usuário:

![Aviso atual com duas entradas do pedido e falha ao marcar ciência](fontes/00-01-pendencias.jpg)

### 00.02 Ciente e erro ao registrar ciência

**Situação confirmada pelo print, relato e código.** AdministrativeArrivalNotice renderiza Ciente para a entrada cuja source é correction. O clique executa confirm(entry), que chama administration.central.acknowledgeNotification com key e fingerprint. Essa mutação rejeita explicitamente source === correction com a mensagem “Abra a correção do pedido para registrar a ação.” O catch da interface substitui a rejeição por “Não foi possível registrar sua ciência. Tente novamente.” Fontes V01 e S10/S11.

**Diagnóstico.** A interface oferece uma operação que o servidor não admite para correções. Repetir esse mesmo clique não resolve a incompatibilidade. Nenhuma mutação foi executada nesta auditoria para demonstrar o erro; a ligação e a rejeição estão explícitas no código. Isso não permite atribuir a mesma causa a todos os outros tipos de aviso.

**Proposta validada — DEC-CATALOGO-418, implementação autorizada em DEC-CATALOGO-420; prioridade alta.** Retirar Ciente das entradas de correção e manter Abrir correção. Preservar a regra do servidor: ciência não corrige, não recebe e não conclui o pedido. Para avisos que realmente admitem ciência, manter a ação coerente com o contrato e diferenciar falha transitória, falta de autorização e conteúdo alterado. Exibir um check de ciência somente quando o estado correspondente tiver sido confirmado, em vez de usar o mesmo símbolo como ação e resultado sem distinção.

**Critério de validação.** Uma correção não oferece Ciente; sua abertura aponta para o #000002 correto. Outros avisos com ciência permitida continuam funcionando. Erro mantém o conteúdo visível e orienta a ação aplicável. A alteração visual futura não deve transformar a leitura em decisão operacional nem reduzir checagens de acesso.

### 00.03 Abrir correção e Ver resposta

**Situação atual.** Abrir correção leva ao contexto Correções do setor, passando o pedido. Ver resposta leva à Central por outra chave. AttentionCenterPanel pode abrir Correções do setor, Separação e conferência, Devoluções, Cancelamentos ou a caixa de mensagens administrativa. Fontes S10–S12.

**Confusão observada e risco.** No print há dois destinos concorrendo pela atenção no mesmo pedido. A entrada de uma resposta administrativa pode ser confundida com o lugar onde corrigir o item. Abrir correção também pode revelar um bloqueio de preparo de outro setor, ainda não explicado no aviso.

**Proposta validada — DEC-CATALOGO-418, implementação autorizada em DEC-CATALOGO-420.** Um acesso principal ao contexto operacional atual do pedido e um acesso secundário aos detalhes da atualização. Ao abrir, manter número, motivo, setor responsável e próximo passo visíveis. A volta deve preservar fila, busca e contexto de origem. Somente agrupar entradas cuja relação seja verificável; registros diferentes continuam consultáveis.

**Critério de validação.** O destino aberto corresponde à ação anunciada, preserva o pedido certo e explica o bloqueio atual. Voltar não perde a fila, a busca ou o pedido em análise.

## 01 Lista e operação do pedido recebido

Nas tabelas, **constatado** indica comportamento de código ou evidência visual. **Risco** é uma hipótese de experiência a verificar com o usuário. As propostas não autorizam novas regras de negócio.

| ID e superfície                           | Situação atual                                                                                                                                                  | Ponto confuso ou risco                                                                                                                          | Proposta de ajuste para validar                                                                                                                                                                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01.01 Lista Recebidos**                 | Delivery reúne filas operacionais; a seleção atual aparece no cabeçalho e há navegação no rodapé. A visão depende do perfil. S01/S02.                           | **Constatado:** Delivery nomeia tanto o percurso amplo de atendimento quanto a visão do entregador. **Risco:** confundir módulo, etapa e setor. | Identificar claramente o contexto de Atendimento e a fila Recebidos. Manter seleção/contadores como navegação secundária. Mostrar primeiro os pedidos que o perfil pode tratar, sem mudar permissões.                                          |
| **01.02 Cartão resumido**                 | Identificação, horário, quantidade/total, impressão, contato, ações e CTA contextual compartilham o cartão canônico. S04.                                       | **Risco:** ferramentas e valores concorrerem com a decisão de revisar/aceitar; grade estreita quebrar nomes/ações.                              | Priorizar cliente/número, resumo útil do pedido e a ação atual. Usar controles compartilhados para ferramentas secundárias, com alcance de toque adequado.                                                                                     |
| **01.03 Pedido expandido**                | A seção Pedido expande itens e personalizações; Entrega e Histórico têm aberturas próprias. S04.                                                                | **Risco:** muitas expansões dificultarem entender o que é indispensável antes do aceite.                                                        | Colocar itens/observações relevantes antes da ação. Manter informações de apoio em seções secundárias e expansão previsível. Validar um/vários itens e personalizações longas.                                                                 |
| **01.04 Conversa do pedido**              | O controle de contato abre conversa nativa contextual ao pedido, com estado de comunicação. S04/S13.                                                            | **Risco:** confundir conversa com aceite ou perder o pedido ao fechar o chat.                                                                   | Manter identificação e vínculo do pedido durante a conversa; voltar ao mesmo cartão. Enviar/ler mensagem não deve aparecer como aceite do pedido.                                                                                              |
| **01.05 Entrega ou retirada**             | A seção Entrega mostra bairro/endereço ou retirada no balcão. A edição possui controle próprio. S04/S06.                                                        | **Risco:** usar o mesmo termo para modalidade, endereço e etapa de entrega física.                                                              | Exibir modalidade e destino de forma compacta. Detalhar endereço quando necessário; preservar consulta e edição como ações distintas.                                                                                                          |
| **01.06 Forma de pagamento**              | O cartão usa OrderPaymentDetails para preferência/forma e edição condicionada. S04/S07.                                                                         | **Risco:** preferência informada parecer pagamento já recebido.                                                                                 | Distinguir a forma combinada do estado financeiro real. Mostrar apenas o estado autorizado e comprovado; recebimento financeiro mantém seu fluxo próprio.                                                                                      |
| **01.07 Aceitar ou Revisar**              | CatalogAcceptance usa canAccept e versão; oferece Aceitar ou Revisar. Aceite cria ordem e rotas, mas não conclui preparo. S03/S05.                              | **Risco:** não ficar claro o que Aceitar provoca e qual setor recebe cada item.                                                                 | Usar uma ação principal coerente com a revisão atual, próxima das informações essenciais. Informar os destinos relevantes derivados das rotas. Não acrescentar uma etapa intermediária de encaminhamento sem necessidade aprovada.             |
| **01.08 Pedido alterado**                 | Conteúdo alterado exibe revisão necessária e pode impedir o aceite. S03/S04.                                                                                    | **Risco:** mensagem genérica exigir que o usuário descubra o que precisa revisar.                                                               | Indicar o conteúdo que exige revisão, quando o dado estiver disponível; preservar o rascunho permitido. Revalidar a versão antes de aceitar.                                                                                                   |
| **01.09 Resultado do aceite**             | A ação tem Aceitando, Aceito e erro. O componente grava saved, sem navegar por conta própria para a próxima fila; consultas atualizam a posição do pedido. S03. | **Constatado:** não há navegação de etapa no componente de aceite. **Risco:** usuário não perceber onde o pedido foi parar.                     | Confirmar o aceite e o destino factual em um retorno claro. Manter o atendimento na fila de trabalho para o próximo pedido; revisar a necessidade de um acesso secundário ao pedido aceito. Erro conserva a possibilidade de reintento seguro. |
| **01.10 Impressão**                       | Há impressão preliminar e pós-aceite; abre janela, valida revisão, registra emissão e pode falhar por popup bloqueado. S04/S14.                                 | **Risco:** impressão preliminar ser confundida com aceite/preparo; janela bloqueada parecer botão sem efeito.                                   | Identificar a finalidade da ficha e o estado do pedido. Dar feedback específico quando a janela não abrir. Impressão não muda a etapa física nem substitui aceite.                                                                             |
| **01.11 Histórico**                       | Seção própria agrega andamento, mudanças e impressões. S04/S14.                                                                                                 | **Risco:** consulta histórica ocupar o lugar da ação necessária agora.                                                                          | Deixar histórico acessível como apoio, com autores/horários e contexto; voltar à ação principal sem perder o pedido.                                                                                                                           |
| **01.12 Alterar pedido e itens**          | OrderSectionActions reutiliza o editor comercial de OrderActionsMenu/OrderChanges; adicionar e editar dependem do estado e da autorização. S15.                 | **Risco:** ícones de adicionar, editar e voltar terem efeitos distintos pouco explicados.                                                       | Ações próximas ao conteúdo que alteram, com rótulo acessível e salvamento claro. Mostrar a consequência sobre a revisão quando houver; preservar regras de autorização.                                                                        |
| **01.13 Alterar entrega**                 | Diálogo Alterar entrega permite modalidade/endereço e contém ações de salvar endereço/entrega. S06.                                                             | **Risco:** usuário confundir salvar um endereço com concluir a alteração do pedido; formulário longo no teclado mobile.                         | Tornar claro o alcance de cada salvamento e o que falta confirmar. Agrupar campos e manter a ação final alcançável com teclado aberto.                                                                                                         |
| **01.14 Alterar pagamento**               | Diálogo Alterar forma de pagamento, combinações/validações e Salvar pagamento. S07.                                                                             | **Risco:** editar a combinação parecer cobrança ou quitação.                                                                                    | Identificar que a ação altera o combinado. Resumo do que muda e confirmação coerente com as restrições financeiras existentes.                                                                                                                 |
| **01.15 Cancelar/solicitar cancelamento** | As ações e confirmações variam conforme papel e estado; há autorização pendente e resultado relacionado a devolução. S15.                                       | **Risco:** solicitação parecer cancelamento já aprovado; fechar diálogo parecer desfazer fato salvo.                                            | Explicitar se está solicitando ou executando. Mostrar resultado e responsável pela próxima decisão; manter retorno/desistência anteriores à confirmação.                                                                                       |

## 01.02 Cartão resumido validado

### Situação confirmada antes do lote DEC-CATALOGO-420

O componente canônico é OrderSummaryCard, integrado por CatalogOperationalOrderCard. O cabeçalho apresenta nome, número e horário em linhas próprias nas filas. Impressão, conversa e cancelamento/solicitação ficam em uma faixa de ferramentas. Quantidade e total ficam em uma superfície interna destacada; a ação de aceite aparece depois. Retorno só existe quando a disponibilidade e o estado o permitem. S03/S04/S15.

Na **Grade**, gridSummary esconde o corpo até expandir e inclui um controle tonal de expansão. Na **Lista**, showBody é verdadeiro independentemente de detailsOpen: o componente monta Pedido antes do CTA e, depois, os dados de apoio, Entrega e Histórico. Montar as seções não significa abrir todos os detalhes internos. Portanto, a Lista atual não tem o mesmo resumo inicial da Grade. S04.

O CTA canônico compacto mostra Aceitar ou Revisar conforme canAccept e a versão do pedido, com busy, erro e resultado próprios. Alteração e cancelamento geram atenção factual. Autorizações pendentes também podem sinalizar o cancelamento. Ações e dados não disponíveis ao perfil não devem ser inventados na proposta. S03/S04/S15.

### Pontos confusos ou riscos

- **Constatado:** o modo de visualização também muda quanto conteúdo do pedido é montado, além do número de colunas.
- **Hipótese a validar:** total, ferramentas e superfícies internas competem com identificação e próxima ação; a lista perde capacidade de comparação quando cada pedido inclui as seções de apoio.
- **Hipótese a validar:** cancelamento sempre exposto pode receber destaque semelhante ao aceite, enquanto ícones de conversa e expansão sem rótulo dependem de reconhecimento. O acesso precisa continuar identificado e disponível por toque e teclado.

### Proposta 01.02 validada em DEC-CATALOGO-419

Validação humana registrada; implementação autorizada em DEC-CATALOGO-420 e aceite do resultado no aparelho pendente.

1. **Identificação:** nome completo com quebra natural; número e horário em uma segunda linha compacta. Sem cortar o nome, substituir a data factual por tempo estimado ou acrescentar avatar decorativo.
2. **Resumo:** quantidade e total na mesma faixa, sem caixa interna, bordas ou linhas decorativas. Preservar os campos autorizados e a leitura de valores longos.
3. **Próxima ação:** um CTA principal Aceitar ou Revisar, conforme a regra atual. Ao lado, controles tonais de conversa e expansão. Não adicionar um CTA intermediário nem transformar aceite em recebimento, pagamento ou preparo concluído.
4. **Ações secundárias:** reunir impressão e cancelamento/solicitação em Mais ações, respeitando a disponibilidade e as permissões existentes. Retorno, quando elegível, fica identificado nesse contexto, sem perder o destino ou a condição atual. Alteração e histórico mantêm seus acessos nos detalhes a validar nos IDs próprios.
5. **Resumo na Lista:** iniciar compacto também em Lista. Expandir revela Pedido antes da ação principal e os dados de apoio depois, preservando a prioridade da DEC-CATALOGO-412. Abrir/recolher mantém busca, fila, identidade e ações em andamento. Conteúdo expandido será refinado na 01.03; esta proposta trata da entrada e saída do resumo.
6. **Exceções visíveis:** pedido alterado, cancelado, bloqueio factual ou autorização pendente continuam perceptíveis sem depender exclusivamente de abrir Mais ações. Não mostrar estado redundante quando o CTA já o comunica integralmente.
7. **Dia e noite:** superfícies e controles canônicos, com musgo no dia e cinza sobre grafite à noite. Nome longo, total alto, um/vários itens, Grade/Lista e toque em largura estreita fazem parte da validação.

A prévia usa dados ilustrativos, sem operar pedidos. A validação da 01.02 em DEC-CATALOGO-419 complementa a organização da fila aprovada na 01.01. A 01.03 detalha o conteúdo expandido, a 01.07 validará critérios e consequências do aceite e a 01.09, o feedback de processamento/resultado. Essas regras permanecem preservadas.

**Critério de validação 01.02:** identificar cliente, pedido, quantidade, total e próxima ação sem expandir; localizar conversa, ferramentas e abertura com controles acessíveis; reconhecer exceções factuais. A mesma hierarquia deve servir à Lista e à Grade, com reflow adequado e sem variantes locais de controles equivalentes.

## 01.03 Pedido expandido e detalhes dos itens validado

### Situação confirmada antes do lote DEC-CATALOGO-420

Na Grade, OrderSummaryCard usa detailsOpen para montar o corpo do cartão. CatalogOperationalOrderCard mantém uma abertura separada, parts.pedido, inicialmente false. Por isso, expandir o cartão pode revelar o cabeçalho Pedido sem abrir seus itens; o CTA Revisar abre essa parte diretamente. Na Lista, as seções já são montadas, mas Pedido ainda possui abertura própria. S03/S04/S21.

Ao abrir Pedido, CatalogItems consulta os dados autorizados e usa OperationalItemCard → recipe → OrderItemCard. A apresentação atual inclui nome, quantidade/unidade e preço disponível; depois composição, tamanho/opção, borda, seções de retiradas/adicionais e observação. Nas pizzas, a projeção distingue cada metade e escolhas da pizza inteira. Os blocos de item possuem superfície/borda e as seções internas podem acrescentar divisórias. S21/S22.

Há ferramentas condicionais no cabeçalho e por item. Exclusão só aparece quando as regras a permitem, inclusive a condição de mais de um item comercial ativo; ações de preparo/retorno possuem sua própria disponibilidade. O corpo mantém Pedido antes do CTA e os dados de apoio depois. Carregamento apresenta Carregando; o tratamento de falha/autorização depende também da TrackingBoundary. S04/S15/S21.

### Pontos confusos ou riscos

- **Constatado:** a expansão externa e a abertura de Pedido são controles distintos na Grade; abrir o cartão não garante ver os itens.
- **Constatado:** a composição original precede retiradas e a observação no fluxo de leitura do item.
- **Hipótese a validar:** receitas longas e bordas/superfícies encaixadas dificultam localizar o que foi solicitado de diferente antes de aceitar.
- **Hipótese a validar:** excesso de ferramentas próximas ao título compete com a conferência; juntar escolhas de metades sem escopo poderia causar preparo incorreto. A simplificação não deve eliminar essa distinção.

### Proposta 01.03 validada em DEC-CATALOGO-420

1. **Uma expansão de entrada:** ao expandir o resumo aprovado na 01.02, abrir Pedido com todos os itens autorizados visíveis. Não exigir um segundo toque para iniciar a leitura nem aceitar/revisar automaticamente ao abrir.
2. **Leitura por item:** nome, quantidade/unidade, preço disponível, tamanho/opção e borda; depois retiradas, adicionais e observação. Campos vazios não ganham linha própria. Separar itens por espaço, com um único contexto visual, reduzindo caixas e divisórias decorativas.
3. **Composição original consultável:** no Atendimento, deixar a receita original em uma abertura secundária identificada. Manter todas as escolhas e observações visíveis; a composição não substitui a configuração solicitada. Em meio a meio, conservar os rótulos de cada metade e Pizza inteira tanto nas escolhas quanto na receita.
4. **Valores e quantidades:** explicitar preço unitário quando houver, preservar unidade de venda e quantidade fracionária e usar os valores autorizados. Não reprecificar pelo mockup, somar adicionais novamente ou inferir subtotal ausente. A contagem atual deriva das quantidades e não será redefinida nesta revisão.
5. **Ferramentas secundárias:** reunir adicionar/editar pedido e ações elegíveis de item em menus contextuais identificados. Preservar confirmação, permissões, disponibilidade e rascunhos. Uma ação comercial não pode ser confundida com conferência física ou aceite.
6. **Continuidade:** manter o CTA após os itens e os dados de apoio abaixo. Recolher retorna ao mesmo resumo, preservando fila, busca, identidade e ações em andamento. Refinamento de critérios de aceite permanece na 01.07; estados de processamento/resultado na 01.09.
7. **Estados e temas:** musgo no dia e controles cinza sobre grafite à noite, via componentes canônicos. Mensagens de carregamento, erro, acesso e conteúdo alterado devem impedir que ausência de dados pareça pedido vazio ou revisão concluída. Não esconder bloqueios existentes na composição ou nos menus.

**Critério de validação 01.03:** ao expandir uma vez, localizar todos os itens, quantidades, escolhas e observações antes da ação principal; distinguir composição original, cada metade e alterações globais; consultar dados de apoio sem perder o pedido. Conferir um/vários itens, item simples, pizza inteira/meio a meio, nomes/textos longos, sem personalizações, unidade/kg, quantidade fracionária e ausência de dados autorizados.

O checkpoint trata da leitura de Entrada/Atendimento. Adaptadores de preparo, conferência e modalidades equivalentes devem preservar seus dados e regras; a receita necessária ao posto de produção não será ocultada por esta proposta sem a revisão da etapa 02. A prévia usa exemplos ilustrativos de pizza e pão de queijo e permite comparar casos e temas; não opera pedidos.

## 01 Criação manual e entradas condicionais

Estes itens pertencem à mesma etapa de Entrada/Atendimento. A inspeção inicial localizou o caminho ativo e os controles; a análise visual detalhada ocorrerá ao chegar a cada ID.

| ID e superfície                           | Situação atual                                                                                                                                      | Ponto confuso ou risco                                                                                             | Proposta de ajuste para validar                                                                                                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **01.16 Novo pedido**                     | NovoPedidoModal reúne canal, modalidade, observação e CustomerPicker. Abrir pedido exige cliente válido; delivery não aceita consumidor geral. S08. | **Risco:** confundir origem com modalidade; tratar a abertura como pedido já confirmado.                           | Nomear cada escolha pela finalidade e identificar a fase de criação. Manter um próximo passo evidente, com os bloqueios explicados apenas quando necessários.                                          |
| **01.17 Cliente**                         | CustomerPicker é o componente de seleção vinculado à abertura; cadastro e restrições devem ser verificados dentro dele. S08/S16.                    | **Risco a validar:** alternar busca/cadastro e voltar sem saber qual cliente ficou selecionado.                    | Manter seleção atual visível e retorno ao mesmo pedido. Catalogar os subestados de cadastro e duplicidade durante a revisão deste ID, sem presumir regras novas de CPF/telefone.                       |
| **01.18 Escolha/configuração de produto** | OperationalProductPicker, ProductSheet/PizzaBuilder e OperationalItemEditor compõem catálogo, configurações e edição. S08/S17.                      | **Risco:** voltar ao catálogo perder seleção ou quantidade; editar parecer incluir outro item.                     | Diferenciar incluir e editar, preservar escolhas e apresentar resumo/valor antes de aplicar. Revisar produto simples, pizza, adicionais, retiradas e observação como variantes identificadas deste ID. |
| **01.19 Sacola**                          | A página de venda possui diálogo Sacola, edição e confirmação de exclusão de item. S08.                                                             | **Risco:** inclusão local parecer confirmação final do pedido; excluir ter alcance pouco claro.                    | Resumir quantidade/total e fase do pedido; ação atual evidente. Exclusão confirma o item afetado; retorno preserva o atendimento.                                                                      |
| **01.20 Dados delivery**                  | ModalDadosDelivery reúne cliente, telefone e endereço; pode ser solicitado na sequência de confirmação quando falta endereço. S08/S18.              | **Risco:** repetição de dados entre cliente, endereço e pedido; perder o contexto da confirmação.                  | Reaproveitar dados existentes e pedir apenas o necessário. Deixar claro que salvar os dados devolve à revisão/confirmacão correspondente.                                                              |
| **01.21 Revisar/confirmar manual**        | OrderReview apresenta Revisar pedido e Confirmar pedido. A revisão e valores são revalidados na operação. S08.                                      | **Risco:** Abrir pedido, Sacola e Confirmar pedido parecerem o mesmo evento.                                       | Explicitar a fase atual e apresentar um resumo final coerente. A confirmação informa o destino operacional real, preservando idempotência e validações.                                                |
| **01.22 Mesa/comanda/rodada**             | App usa PresencialPage/TablesPanel; há abertura, comanda e acréscimos/rodadas. S01/S19.                                                             | **Risco:** misturar o fechamento de uma rodada com encerramento da mesa ou pagamento.                              | Manter mesa/comanda/rodada identificadas. Revisar abertura, detalhe, inclusão e confirmação como partes do mesmo atendimento; não aplicar sequência de entregador à mesa.                              |
| **01.23 Encomenda**                       | Filas A confirmar e Agendadas antecedem Em preparo/Prontas/Concluídas/Canceladas; há prazo e detalhes próprios. S09.                                | **Risco:** pedido agendado parecer imediatamente pronto para produção.                                             | Identificar prazo e próximo compromisso de cada fila. Preservar confirmação/agendamento até validar esta modalidade.                                                                                   |
| **01.24 Solicitação vista pelo cliente**  | OrderDetail para customer usa leitura e acompanhamento autorizados, detalhes e total, com histórico próprio. S04.                                   | **Risco:** solicitação enviada parecer aceita pelo estabelecimento; termos divergentes entre cliente e atendente.  | Conferir correspondência entre o estado comunicado ao cliente e o fato operacional. Mapear a confirmação de envio e alterações sem prometer aceite antecipado.                                         |
| **01.25 Conversas gerais**                | O destino ativo de Conversas usa Inbox/ChatPanel nativos; não usa a grande recepção demonstrativa antiga. S13.                                      | **Risco:** uma conversa sem pedido vinculado parecer uma nova solicitação já registrada.                           | Identificar vínculo e estado do atendimento. Registrar explicitamente o pedido pelo fluxo autorizado; distinguir comunicação, criação e aceite.                                                        |
| **01.26 Todos/Histórico**                 | Consultas acessíveis pelo seletor de Delivery; Todos usa agrupamento operacional por setores. S02/S20.                                              | **Risco:** pedido aparecer em consulta e fila de trabalho como se fossem tarefas distintas; atuar no setor errado. | Sinalizar contexto de consulta e o estado atual do pedido. Preservar a ação canônica e as permissões ao abrir um resultado.                                                                            |

## Implementação DEC-CATALOGO-420

O lote implementa **01.01–01.03 e 00.01–00.03** nos componentes canônicos, dia e noite. Não antecipa a aprovação das demais telas.

- Atendimento/Recebidos ganha contexto explícito e Lista inicial, com preferência própria persistida; Grade permanece disponível. As preferências das outras filas não são sobrescritas.
- Cartão resumido em Lista/Grade: nome completo, protocolo/data juntos, quantidade/total na mesma faixa, Aceitar/Revisar com conversa e expansão tonais. Impressão, alteração e cancelamento elegíveis ficam no menu compartilhado. Abrir/recolher mantém a mesma instância do CTA.
- Uma expansão revela os itens autorizados. Escolhas e observações precedem a composição original consultável; metades e Pizza inteira continuam identificadas. A receita visível dos postos de Produção permanece preservada. Dados de apoio e histórico ficam depois do CTA.
- Avisos aparecem compactos sob a busca, com pedidos e atualizações contados separadamente. O agrupamento usa a referência tipada do pedido, preserva eventos/fingerprints e mantém a ação principal da correção e os detalhes das respostas. Pendências impeditivas já autorizadas também aparecem junto ao cartão correspondente.
- Correção não oferece Ciente. Outros tipos mantêm ciência apenas quando admitida pelo contrato; falhas não apagam o aviso. O servidor continua rejeitando ciência de correções. Voltar da Central preserva a fila e a busca montadas.
- A projeção de notificações acrescenta vínculos/metadados factuais dos mesmos registros autorizados; não amplia destinatários, acesso ou operações. Resposta de impedimento aponta para a referência da conferência que a originou.

Evidências de testes, preview e verificações finais: [420-validacao.md](../decisoes/420-validacao.md). Testes isolados e cenário visual identificado não equivalem a operar um pedido real no celular.

## Registro de validação e próximo checkpoint

O usuário validou **01.01 e 00.01–00.03** em DEC-CATALOGO-418, **01.02** em DEC-CATALOGO-419 e **01.03**, com implementação deste lote, em DEC-CATALOGO-420. O aceite do resultado depende da observação no aparelho. O próximo checkpoint de revisão é **01.04 — Contato/conversa vinculada ao pedido**; ainda não foi validado.

| ID    | Proposta humana validada | Implementação autorizada | Verificação do lote     | Resultado aceito |
| ----- | ------------------------ | ------------------------ | ----------------------- | ---------------- |
| 01.01 | Sim — DEC-CATALOGO-418   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |
| 00.01 | Sim — DEC-CATALOGO-418   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |
| 00.02 | Sim — DEC-CATALOGO-418   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |
| 00.03 | Sim — DEC-CATALOGO-418   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |
| 01.02 | Sim — DEC-CATALOGO-419   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |
| 01.03 | Sim — DEC-CATALOGO-420   | Sim — DEC-CATALOGO-420   | Implementado/verificado | Pendente         |

## Fontes verificáveis

As referências abaixo identificam o arquivo e o trecho funcional, sem apresentar leitura de código como teste físico no celular.

- **V01:** [print recebido do usuário](fontes/00-01-pendencias.jpg); o relato adicional confirma falha ao clicar em Ciente.
- **V02:** [validação humana de 01.01 e 00.01–00.03](../decisoes/DEC-CATALOGO-418-fonte.md), com referência à comparação aprovada e à continuidade pela 01.02.
- **V03:** [validação humana de 01.02](../decisoes/DEC-CATALOGO-419-fonte.md), com referência ao cartão aprovado e à continuidade pela 01.03 dia/noite.
- **V04:** [validação de 01.03 e autorização de implementação](../decisoes/DEC-CATALOGO-420-fonte.md), incluindo limites, referências e preview local.
- **S01:** [App.tsx](../../../src/App.tsx), seleção de CatalogReceptionPage/DispatchPage por perfil e destinos presencial, venda, encomendas e conversas.
- **S02:** [catalog-reception/page.tsx](../../../src/pages/catalog-reception/page.tsx), stages, Reception, grupos e OperationalStageFooter.
- **S03:** [CatalogAcceptance.tsx](../../../src/pages/whatsapp/CatalogAcceptance.tsx), needsReview, onAccept e feedback de aceite.
- **S04:** [OrderTracking.tsx](../../../src/pages/catalog/_components/OrderTracking.tsx), CatalogOperationalOrderCard, OrderDetail e seções do cartão.
- **S05:** [attendanceOrders.ts](../../../convex/catalog/attendanceOrders.ts), review e accept, criação de rotas/workItems e enqueueConference.
- **S06:** [OrderFulfillmentControl.tsx](../../../src/pages/operations/OrderFulfillmentControl.tsx), diálogo Alterar entrega e ações de salvamento.
- **S07:** [OrderPaymentDetails.tsx](../../../src/pages/operations/OrderPaymentDetails.tsx), diálogo Alterar forma de pagamento e resumo por forma.
- **S08:** [venda/page.tsx](../../../src/pages/venda/page.tsx), [NovoPedidoModal.tsx](../../../src/pages/venda/_components/NovoPedidoModal.tsx) e [OrderReview.tsx](../../../src/pages/venda/_components/OrderReview.tsx).
- **S09:** [encomendas/page.tsx](../../../src/pages/encomendas/page.tsx) e [encomendas/contracts.ts](../../../convex/encomendas/contracts.ts), filas e condições de encomenda.
- **S10:** [AdministrativeArrivalNotice.tsx](../../../src/pages/dashboard/_components/AdministrativeArrivalNotice.tsx), confirm, botão Ciente e mapeamento do erro genérico.
- **S11:** [administration/central.ts](../../../convex/administration/central.ts), entries, notificationSnapshot e acknowledgeNotification, rejeição explícita de source correction.
- **S12:** [AttentionCenterPanel.tsx](../../../src/pages/dashboard/_components/AttentionCenterPanel.tsx), destinos por source e entrada de Correções/Conferência.
- **S13:** [whatsapp/page.tsx](../../../src/pages/whatsapp/page.tsx), export default WhatsAppReceptionPage; [chat/Inbox.tsx](../../../src/pages/chat/Inbox.tsx), [chat/ChatPanel.tsx](../../../src/pages/chat/ChatPanel.tsx) e [OperationalOrderContact.tsx](../../../src/pages/catalog/_components/OperationalOrderContact.tsx).
- **S14:** [ProductionPrintControl.tsx](../../../src/pages/operations/ProductionPrintControl.tsx), modo preliminary, janela de impressão e revalidação.
- **S15:** [OrderSectionActions.tsx](../../../src/pages/operations/OrderSectionActions.tsx), [OrderActionsMenu.tsx](../../../src/pages/operations/OrderActionsMenu.tsx) e [OrderChanges.tsx](../../../src/pages/operations/OrderChanges.tsx).
- **S16:** [CustomerPicker.tsx](../../../src/pages/clientes/CustomerPicker.tsx), dependência do cadastro/seleção da abertura.
- **S17:** [OperationalProductPicker.tsx](../../../src/pages/catalog/_components/OperationalProductPicker.tsx) e [OperationalItemEditor.tsx](../../../src/pages/catalog/_components/OperationalItemEditor.tsx).
- **S18:** [ModalDadosDelivery.tsx](../../../src/pages/venda/_components/ModalDadosDelivery.tsx), dados do pedido manual.
- **S19:** [presencial/page.tsx](../../../src/pages/presencial/page.tsx) e [TablesPanel.tsx](../../../src/pages/presencial/TablesPanel.tsx).
- **S20:** [CatalogReceptionPanel.tsx](../../../src/pages/whatsapp/CatalogReceptionPanel.tsx) e [GroupedOperationalOrders.tsx](../../../src/pages/whatsapp/GroupedOperationalOrders.tsx).
- **S21:** [OrderItemsPreview.tsx](../../../src/pages/catalog/_components/OrderItemsPreview.tsx), [InlineOrderSection.tsx](../../../src/pages/catalog/_components/InlineOrderSection.tsx), [OperationalItemCard.tsx](../../../src/pages/catalog/_components/OperationalItemCard.tsx) e [OrderItemCard.tsx](../../../src/pages/catalog/_components/OrderItemCard.tsx): abertura, consultas, adaptadores, campos e ferramentas condicionais.
- **S22:** [preparationRecipe.ts](../../../convex/catalog/preparationRecipe.ts), [bagContracts.ts](../../../convex/catalog/bagContracts.ts) e [orderCardHelpers.ts](../../../convex/operations/orderCardHelpers.ts): projeção de escolhas por escopo, valores e contagem factual.
