# Fechamento de pedido — unidade 1

Fonte do escopo: `DEC-CATALOGO-225`, conversa local de 2026-10-04. Este documento acompanha o checklist aprovado. A etapa 1 está concluída documentalmente; a estrutura da etapa 2 foi aprovada pelo usuário na `DEC-CATALOGO-227`; a matriz da etapa 3 foi aprovada na `DEC-CATALOGO-229`; os checkpoints de interface 4.1 e 4.2 estão implementados em rascunho local. A DEC-CATALOGO-235 salva endereços neste navegador e aplica a regra inicial de frete na revisão. A DEC-CATALOGO-237 implementa a base privada do cliente com testes isolados, sem ativação no servidor ou conexão com a interface. Cotação autoritativa, envio e funcionalidades operacionais ainda estão pendentes.

## Escopo inicial confirmado

- Pedidos pelo catálogo online somente na unidade 1 (Matriz). O usuário confirmou unidade 2 = Filial; preservar suas demais operações e dados.
- Entrega ou retirada no balcão.
- Atendente confere e aceita antes de liberar para preparo.
- Pagamento presencial por crédito, débito, Pix ou dinheiro, na entrega ou no balcão.
- Frete inicial: R$ 3,00 urbano; Linha, Chácara, Lote, BR ou RO estabelecem R$ 5,00 desde o primeiro endereço salvo, para todos os endereços do cliente, editável pelo gerente (DEC-CATALOGO-235). Cobrar o frete em todos os pedidos de entrega, sem gratuidade por valor do pedido (DEC-CATALOGO-228). Não reajustar pedidos já recebidos. Distâncias/faixas são uma evolução futura, sem mapas neste início.
- Maquinetas informadas: Sipag e Cielo. Instituição informada: Sicoob. Contratos, modelos, habilitações e conectores de integração ainda não confirmados.
- Entregador registra entrega, recebimento e problemas. Caixa faz a conferência financeira e a prestação de contas no retorno.
- Preparar o modelo para integração futura; não oferecer cobrança online, aprovação automática ou sincronização bancária inexistentes.
- Integração fiscal fora do escopo inicial informado pelo usuário. Não foi realizada avaliação de obrigação fiscal.
- Preservar o catálogo aprovado e reutilizar seus componentes canônicos, tipografia, seleções, cores e divisórias.

## Endereços do cliente e do pedido

O usuário pode cadastrar mais de um endereço para entrega. Os endereços são associados ao cliente; ele escolhe um endereço para cada pedido ou cadastra outro.

O endereço selecionado precisa ser copiado para o registro do pedido, preservando o local combinado naquele momento. Uma alteração posterior no cadastro não pode modificar silenciosamente o destino de um pedido em andamento ou o histórico de uma entrega concluída.

A base atual permite um array de endereços em `clientes.enderecos`, mas a gestão desses endereços pelo catálogo ainda precisa ser construída. O contato salvo no navegador não é comprovação de identidade. A recuperação de dados privados e os controles de acesso serão especificados nas etapas 2 e 3 antes de disponibilizar endereços do cliente.

Na DEC-CATALOGO-229, o usuário confirmou que cidade, UF e CEP não devem ser solicitados. Endereço em texto livre admite rua, avenida, linha, travessão e outros nomes, sem classificar endereço rural. Número tem opção "Sem número"; bairro/localidade identifica o local; complemento e referência são opcionais. Não foram definidos apelidos como Casa/Trabalho, endereço padrão, limites de quantidade ou preenchimento automático.

## Checklist e checkpoints

| Etapa | Construção | Critério de conclusão | Situação |
| --- | --- | --- | --- |
| 1 | Registrar escopo, fontes, preservação, endereços e sequência. | DEC e contrato documental presentes; checklist local verificável; validação da preservação. | Concluída documentalmente pela DEC-CATALOGO-225. |
| 2 | Separar pedido, pagamento, recebimento e prestação de contas. | Contratos, estados, vínculos, auditoria, valores e contexto de unidade especificados e revisáveis. | Estrutura aprovada pelo usuário na DEC-CATALOGO-227; implementação pendente. |
| 3 | Alinhar acessos de cliente, Atendimento, Produção/Separação, Delivery, Caixa e Gerente. | Permissões no servidor e acesso privado aos dados; política explícita de recebimento pelo entregador. | Matriz aprovada na DEC-CATALOGO-229; execução técnica pendente. |
| 4 | Construir o fechamento do cliente. | Contato, entrega/retirada, vários endereços, pagamento/troco e revisão seguindo componentes aprovados. | Checkpoints 4.1 e 4.2 implementados em rascunho local: contato, modalidade, endereços, pagamento presencial, troco e revisão com edição. Cotação definitiva de entrega e integração operacional pendentes. |
| 5 | Persistir o pedido de forma confiável. | Sacola e configurações preservadas; duplicidade evitada; número e sucesso somente após gravação. | 5.1: mapa local na DEC-CATALOGO-234. 5.2A: endereços locais e revisão na DEC-CATALOGO-235. 5.2B: base privada de contexto implementada e testada isoladamente na DEC-CATALOGO-237. Conexão da interface, ativação do contexto, edição gerencial, cotação autoritativa e envio público pendentes. |
| 6 | Conectar Atendimento, preparo e conferência. | Aprovação antes do preparo; rota conforme o item; mudanças comunicadas e registradas. | A iniciar. |
| 7 | Preparar a saída do entregador. | Responsável, endereço, contato, valor, forma, troco e instrução da maquineta disponíveis. | A iniciar. |
| 8 | Confirmar entrega e recebimento no celular. | Registros independentes; dados do pedido reaproveitados; sucesso após salvar; falha de conexão explícita. | A iniciar. |
| 9 | Registrar problemas. | Motivo e observação quando necessária; encaminhamento ao responsável; sem marcar recebimento inexistente. | A iniciar. |
| 10 | Receber no balcão e conferir prestação de contas. | Retirada e recebimento registrados; dinheiro/troco/transações conferidos; divergências e correções auditáveis. | A iniciar. |
| 11 | Preparar classificação financeira e integração futura. | Venda sem duplicidade; origem manual/integrada prevista; referências, contas e setores definidos por fonte aprovada. | A iniciar. |
| 12 | Harmonizar o design e validar a jornada completa. | Testes pertinentes, build e guards; revisão desktop/mobile, permissões, falhas, ocorrências e duplicidade. | A iniciar. |

Cada etapa deve ter contrato próprio com decisões, arquivos permitidos, arquivos protegidos e referências. A aprovação do checklist não libera automaticamente novos detalhes de negócio, visual, copy ou todas as etapas em uma única execução. A comunicação mantém a numeração 1 a 12.

## Primeira tela após Fechar pedido — proposta para a etapa 4

Esta seção organiza a primeira tela autorizada na DEC-CATALOGO-229. O checkpoint 4.1 usa o painel da sacola, campos de contato compartilhados e controles canônicos; ainda não cria um pedido.

1. Exibir os dados de contato já informados, com possibilidade de editar. Solicitar somente os dados necessários que estiverem faltando.
2. Permitir escolher Entrega ou Retirada no balcão, sem presumir uma escolha.
3. Para Entrega, permitir selecionar um endereço do cliente ou cadastrar outro. A escolha fica no rascunho do fechamento e precisa ser confirmada antes do envio.
4. Para Retirada no balcão, dispensar campos de endereço de entrega.
5. Permitir continuar para forma de pagamento e, depois, revisão final. Não criar pedido operacional nem liberar produção ao apenas abrir ou avançar esta tela.

As marcações e ações reutilizam os componentes canônicos já aprovados. Título "Fechar pedido", retorno à sacola, fundo atenuado, corpo rolável, teclado e Ajuda seguem a superfície existente. O CTA "Continuar", reservado no checkpoint 4.1, está conectado no 4.2 após contato/modalidade e endereço válido para entrega. A abertura preserva a sacola; contato, modalidade, endereços, pagamento e edição em curso do rascunho são preservados ao retornar/fechar e reabrir, durante a mesma montagem da página. Não persistir endereços no navegador nem no banco nesta fase; ao recarregar a página, o rascunho novo ainda não é recuperado.

## Informações que ainda serão definidas no momento adequado

- Identidade operacional confirmada: unidade 1 = Matriz; unidade 2 = Filial. Verificar a chave real do contexto e as divergências legadas antes de gravar novos pedidos; sem renomear registros antigos automaticamente.
- Identificação inicial aprovada na DEC-CATALOGO-235: dados no mesmo aparelho/navegador, sem recuperar cadastro antigo de outro aparelho apenas pelo telefone. Contexto validado no servidor e saída/revogação ainda serão conectados. Informar um telefone não autoriza expor um cadastro.
- Regra inicial de R$ 3,00/R$ 5,00 confirmada na DEC-CATALOGO-235; cálculo local em revisão implementado. A edição gerencial da condição rural, cotação no servidor, auditoria/vigência e prazos permanecem para integração. Todo pedido de entrega paga frete; a oferta de frete grátis foi retirada na DEC-CATALOGO-228. Distâncias/faixas não são usadas neste início.
- Cidade/UF da unidade usadas internamente no envio futuro, identificação segura e persistência dos endereços; eventual endereço padrão precisa de decisão própria. A tela não exige cidade, UF ou CEP.
- Vocabulário fechado dos estados, regras de ajustes/cancelamentos e responsáveis pelas exceções.
- Regras específicas de dinheiro/troco, transações e conferência de diferenças.
- Classificações financeiras e departamentos: não há códigos de plano de contas aprovados disponíveis.
- Integração de maquineta e pagamento online como trabalhos próprios, dependentes da solução escolhida, habilitação, conector e testes.

Essas definições não serão preenchidas com valores inventados nem usadas para alterar funcionalidades nesta tarefa.

## Base existente e limites verificados

- `convex/schema.ts`: cliente com vários endereços; endereço próprio no pedido; vendas e eventos de pedido existentes.
- `convex/venda/delivery.ts`: registra saída e entrega; recebimento estruturado e ocorrência ainda ausentes nesse fluxo.
- `convex/caixa/vendas.ts`: fechamento atual depende do estado entregue e cria a venda. Precisa ser alinhado com estados financeiros independentes.
- `convex/operators/manage.ts`: perfil Delivery previsto na documentação ainda não integra a lista operacional aceita.
- `src/pages/catalog/page.tsx`: fechamento operacional não conectado; sacola em estado local.
- `src/pages/catalog/_components/visitorContact.ts`: contato persistido localmente; não equivale a vínculo autenticado com cliente.
- `docs/arquitetura/MHO/MHO-Jornada-Cliente-Catalogo-Digital.md`: recebimento assistido encaminhado ao Caixa.
- `docs/arquitetura/MOP-Matriz-Operacional-de-Perfis.md`: permissões e política futura explícita para recebimento pelo Delivery.

## Controle da etapa 1

- Decisão usada: `DEC-CATALOGO-225`, escopo documental.
- Referência anterior: `%TEMP%/alvorada-checkout225-before.json`.
- Código de execução, schema, imagens, configurações, dependências e guards protegidos.
- As 482 pendências anteriores permanecem fora da tarefa.
- Sem staging, commit, push, chamadas de escrita ao backend ou implementação da tela nesta etapa.
- Validações obrigatórias: `npm run guard:all`, diff documental e comparação integral dos hashes fora do escopo.

O resultado das validações da etapa 1 foi comunicado no fechamento da tarefa e preservado na prova externa `%TEMP%/alvorada-checkout225-proof.json`. A fonte da etapa 1 permanece protegida; a primeira tela do cliente pertence à etapa 4.

## Controle da etapa 2

- Decisão usada: `DEC-CATALOGO-226`, autorização para preparar especificação revisável.
- Detalhamento: `Fechamento-Etapa-2-Contratos-e-Estados.md`, com dados, estados propostos, transições, valores, troco, conferência, auditoria, compatibilidade e cenários de homologação.
- Confirmação do usuário nesta etapa: unidade 1 = Matriz; unidade 2 = Filial.
- Situação: estrutura aprovada pelo usuário na DEC-CATALOGO-227, sem implementação de schema, endpoints, enum ou tela.
- Preservar arquivos de execução, fonte da etapa 1, pendências antigas, HEAD, branch e staging vazio.
- Validar `npm run guard:all`, diff documental e hashes integrais fora do escopo.
- Referência anterior: `%TEMP%/alvorada-checkout226-before.json`; resultado preservado em `%TEMP%/alvorada-checkout226-proof.json`.
- Próximo checkpoint então autorizado: etapa 3, acessos e contexto seguro.

## Controle da etapa 3

- Decisão usada: `DEC-CATALOGO-227`, aprovação da estrutura anterior, frete confirmado e elaboração da matriz de acessos.
- Detalhamento: `Fechamento-Etapa-3-Acessos-e-Permissoes.md`, com perfis, modos, unidades, ações, dados necessários, contexto seguro, entregador, Caixa, frete e critérios futuros.
- Frete registrado como requisito: padrão R$ 3,00, configuração por distância pelo gerente e exceções rurais que podem chegar a R$ 5,00. Sem ativação nem faixas inventadas.
- Situação: matriz aprovada na DEC-CATALOGO-229; permissões e sessões reais permanecem preservadas, com implementação técnica pendente.
- Resposta complementar DEC-CATALOGO-228: cobrar frete do endereço em todos os pedidos de entrega. Oferta de frete grátis acima de R$ 60,00 desativada no cabeçalho e em Promoções, preservando os mecanismos existentes.
- Validar `npm run guard:all`, diff documental, checklist e hashes fora do escopo, preservando as fontes das etapas 1/2.
- Referência anterior: `%TEMP%/alvorada-checkout227-before.json`; resultado: `%TEMP%/alvorada-checkout227-proof.json`.
- Ajuste complementar de publicação: referência `%TEMP%/alvorada-checkout228-before.json`; resultado `%TEMP%/alvorada-checkout228-proof.json`, com testes, lint, build e guards. Permissões, cálculo do frete e configuração gerencial continuam especificações para implementação.
- Próximo checkpoint: etapa 4, primeira tela de fechamento do cliente, com implementação das dependências técnicas sob contrato próprio.

## Controle da etapa 4 — checkpoint 4.1

- Decisão usada: `DEC-CATALOGO-229`, aprovação da matriz, primeiro fechamento e resposta sobre campos do endereço.
- Implementado: abrir pela ação da sacola; contato reaproveitado/editável; entrega/retirada sem escolha presumida; vários endereços no rascunho com seleção e edição; número ou "Sem número"; complemento/referência opcionais; retirada sem exigir entrega.
- Reutilização: mesma superfície da sacola, campos `CatalogContactFields` compartilhados com cadastro, `CatalogChoiceMarker`, tipografia, divisória de Ajuda e retorno canônicos.
- Navegação: retornar/fechar preserva os itens e o rascunho em memória; Escape retorna à sacola. Foco inicial no título, sem abrir teclado automaticamente; corpo rolável e ações ajustados à visualViewport. "Salvar" do endereço usa o dock fixo fora da rolagem.
- Limites: nenhuma consulta privada por telefone, escrita no backend, pedido/venda/recebimento ou valor definitivo de frete. Endereços não foram gravados no banco nem em localStorage. "Continuar" ainda não avança, pois pagamento/revisão são o checkpoint seguinte.
- Validar testes de jornada/contato/contrato, lint, build, `npm run guard:all`, preview e preservação dos hashes fora do escopo.
- Referência anterior: `%TEMP%/alvorada-checkout229-before.json`; resultado: `%TEMP%/alvorada-checkout229-proof.json`.
- Próximo checkpoint: 4.2, pagamento presencial/troco e revisão, com integração das bases necessárias antes do envio operacional na etapa 5.

## Controle da etapa 4 — checkpoint 4.2

- Decisão: DEC-CATALOGO-230, aprovação literal "aprovado, contnue" após o checkpoint 4.1.
- 4.2.1: escolha explícita de Crédito, Débito, Pix ou Dinheiro; indicação de pagamento na entrega ou no balcão. Não há captura online, cartão/PIN/CVV, QR de Pix ou integração com maquineta nesta interface.
- 4.2.2: dinheiro exige "Sem troco" ou "Troco para"; valor declarado convertido e validado em centavos, sem confundir previsão com dinheiro já recebido. Total conhecido revalida o valor após alterações de quantidade. Trocar para cartão/Pix não aplica o troco anterior.
- 4.2.3: revisão de contato, modalidade, endereço selecionado, pagamento, itens e totais. Reutiliza os próprios cards da sacola, incluindo composição, metades, retiradas, adicionais e observação; não soma novamente personalizações já precificadas. "Editar" retorna aos passos e preserva o rascunho. Editar produto usa a ficha existente e retorna à revisão.
- Retirada: frete zero, total e troco previsto conhecidos. Entrega: faixas ainda não definidas, nenhuma cotação criada; revisão local mostra frete/total "A confirmar" e não inventa troco. Pergunta sobre apresentação inicial do frete registrada na fonte da DEC-CATALOGO-230, aguardando resposta. Não assumir frete rural universal nem padrão de R$ 3,00 para todos os endereços.
- "Enviar pedido" fica desabilitado neste checkpoint para ambas as modalidades. Persistência, contexto seguro, total confirmado, envio idempotente, número de pedido e sucesso real pertencem à etapa 5.
- Contato/endereço/pagamento continuam no rascunho em memória. O cadastro de contato existente mantém a persistência anterior; editar contato no fechamento ainda não modifica silenciosamente esse cadastro.
- Validações e prova de preservação: `%TEMP%/alvorada-checkout230-proof.json`, com testes de jornada/valores, regressões de contato/contrato, lint, build, guard e preview responsive. Não houve staging, commit, push ou mudança no backend.
- Próximo checkpoint: etapa 5, completar bases de cotação/contexto seguro e gravação confiável antes de habilitar envio. A aprovação do checkpoint visual não representa implementação concluída de todas as permissões da etapa 3.

## Ajuste do checkpoint 4.2 — rolagem ao preencher

- DEC-CATALOGO-231: correção solicitada com screenshot do bairro focado e complemento cortado pelo limite do corpo acima do teclado.
- O corpo do fechamento acompanha foco, digitação e mudança de área visível, mantendo o campo ativo inteiro e revelando o próximo controle quando ambos cabem. Rola apenas o corpo; cabeçalho e Salvar permanecem fora dele. Se os campos já estiverem visíveis, não há rolagem adicional nem troca de foco ao digitar.
- Próximo/Enter avança pelos campos intermediários do endereço, incluindo complemento e referência, sem salvar antecipadamente. "Sem número" pula o número desabilitado. Composição de texto e Tab permanecem preservados; hints Next/Done somente nos campos de endereço.
- O acompanhamento também atende contato e valor para troco no mesmo corpo, suspenso durante Ajuda ou confirmação de exclusão. Dados, aparência, validações, pagamentos, revisão e limites do rascunho/envio não mudaram.
- Prova e validações em `%TEMP%/alvorada-checkout231-proof.json`: regressões, geometria de visibilidade, redução do visualViewport, lint, build, guard, preview com área reduzida e hashes protegidos. A área reduzida e o visualViewport simulado não equivalem a teste físico no Android. Servidor mobile 5174 verificado com a versão atual do módulo.

## Ajuste do checkpoint 4.2 — Sem número junto ao número

- DEC-CATALOGO-232: aprovação literal "otimo, implemente" para colocar o seletor quadrado "Sem número" à direita, no mesmo contorno do campo Número, retirando a opção debaixo da referência.
- Reutiliza os componentes canônicos e a caixa compartilhada. Campo numérico à esquerda, rótulo acessível preservado e opção à direita. Ao marcar, o input fica vazio/desabilitado sem duplicar a mensagem; o rascunho continua guardando "Sem número". Ao desmarcar, o campo vazio volta a aceitar digitação, como antes.
- A rolagem revela o próximo campo abaixo, ignorando o seletor na mesma linha. Enter/Next continua avançando até Bairro, Complemento e Referência, inclusive pulando o número desabilitado. Salvar permanece no dock existente.
- Demais campos, validações, endereço selecionado/editável, pagamentos, frete e limites de persistência/envio preservados. Página principal e componentes canônicos protegidos.
- Validações e prova em `%TEMP%/alvorada-checkout232-proof.json`: regressões de seleção/gravação/edição, rolagem, lint, build, guard, preview estreito e hashes fora do escopo. Sem staging, commit ou push.

## Ajuste do checkpoint 4.2 — rótulos e campos obrigatórios

- DEC-CATALOGO-233: proposta aprovada com enunciado "Seus dados", rótulos "Nome *" e "Celular (DDD) *" acima das caixas. Nome vazio sem exemplo "Seu nome"; exemplo do celular continua "(69) 99999-9999". Dados reais anteriores permanecem preenchidos e editáveis.
- Legenda "* Campos obrigatórios" uma vez, asteriscos discretos e indicação acessível de obrigatoriedade. No endereço, rótulos visíveis com obrigatoriedade em Endereço, Número ou alternativa "Sem número" e Bairro/localidade; Complemento e Referência / Ponto de entrega identificados como opcionais.
- Rótulo compartilhado reutiliza `CatalogChoiceLabel`; opção explícita do `CatalogContactFields` mantém o cadastro inicial com rótulos ocultos e exemplos anteriores. Nenhuma regra de contato/endereço, persistência, rolagem, teclado, dock, frete, pagamento, revisão ou envio mudou.
- Prova em `%TEMP%/alvorada-checkout233-proof.json`: regressões de cadastro inicial e fechamento com dados vazios/preenchidos, obrigatoriedade/opcionais, DDD e validação existente, alternativa Sem número, lint, build, guard, previews e hashes fora do escopo. Sem staging, commit ou push.

## Controle da etapa 5 — checkpoint 5.1

- DEC-CATALOGO-234: resposta "aprovado, proximo passo" aprova os rótulos anteriores e inicia a etapa 5. Inspeção documental em `Fechamento-Etapa-5-Envio-Confiavel.md`, com fontes locais, reaproveitamento, lacunas e sequência 5.1 a 5.6.
- O fluxo legado exige operador e confirma diretamente para produção. Envio do cliente será solicitação própria e idempotente, antes do aceite do Atendimento, conforme as etapas 2/3; não atribuir ao visitante um operador fictício nem liberar preparo/venda ao enviar.
- Dependências verificadas: contexto privado/unidade, cotação confirmada, mapeamento completo da sacola/personalizações, gravação confiável e feedback depois de persistir. Backend, schema, dados e tela não foram alterados neste checkpoint.
- Resposta sobre frete inicial: rua/avenida sem identificações rurais citadas por R$ 3,00; gerente pode marcar condição rural após receber o pedido por R$ 3,00, passando os próximos a R$ 5,00 sem reajustar o recebido. Perguntas complementares pendentes: primeiro pedido já identificado por Linha/Chácara/Lote/BR/RO e alcance da marcação no cliente com vários endereços. Não aplicar essas partes sem resposta; definições específicas de contexto/recuperação permanecem para seu checkpoint.
- Prova `%TEMP%/alvorada-checkout234-proof.json`: guards, escopo documental e hashes protegidos; fontes anteriores, HEAD, branch e staging preservados. Testes/build do checkpoint 233 não representam validação de envio real novo.

## Controle da etapa 5 — checkpoint 5.2A

- DEC-CATALOGO-235: o usuário resolveu as perguntas anteriores, confirmando R$ 5,00 desde o primeiro endereço identificado como rural, para todos os endereços do cliente, editável pelo gerente; aprovou dados no mesmo aparelho/navegador.
- Endereços salvos, seleção e condição rural passam a ser recuperados neste navegador, em chave versionada própria. O rascunho incompleto em edição não é persistido; o cadastro inicial permanece independente. O texto do endereço é interpretado por palavras próprias, sem falso positivo em Loteamento/Brasil/Roberto ou em referência/complemento.
- Revisão usa R$ 3,00/R$ 5,00 e retirada R$ 0,00; total e troco incluem o frete em centavos. A condição do cliente permanece quando seleciona outro endereço urbano ou edita o texto de endereço rural.
- Limites: etapa 5 ainda em construção. Contexto próprio no servidor, edição gerencial auditável e envio idempotente serão integrados nos checkpoints seguintes. Nenhum pedido, venda, pagamento ou liberação de produção foi criado. Enviar pedido continua indisponível.
- Prova `%TEMP%/alvorada-checkout235-proof.json`: testes pertinentes, regressões, lint, build, guards, previews e hashes protegidos. Sem staging, commit, push ou escrita ao backend.

## Controle da etapa 5 — checkpoint 5.2B

- DEC-CATALOGO-237: base privada por credencial aleatória deste navegador. Criação/reabertura, consulta, edição com versão e revogação idempotente. Somente digest SHA-256 no servidor; resposta limitada ao contato, endereços, seleção, condição rural e versão do próprio contexto. Não recuperar nem fundir cadastros por telefone.
- Matriz fixa no servidor. Verificação somente de leitura confirmou vínculos operacionais `matriz` e `filial-1`, preservando dados e identificações de ambas. Evidência guarda apenas metadados de unidades; nenhum nome, PIN, hash ou cadastro privado.
- Endereços usam o formato aprovado sem cidade/UF/CEP fictícios. Condição rural calculada pelo servidor e mantida após editar ou excluir texto rural. Condição local anterior só pode elevar a classificação na primeira criação; cliente não recebe argumento para editar taxa ou condição.
- Mudanças efetivas têm antes/depois, autor de contexto, unidade, versão e horário. Edição antiga diferente é recusada; repetir dados já salvos não duplica o evento. Revogar impede reutilização da credencial. Credenciais não entram nas respostas de dados nem nos eventos de auditoria.
- Banco isolado de testes: credenciais distintas com mesmo telefone permanecem separadas; ID/unidade/perfil arbitrários não autorizam acesso; clientes operacionais, pedidos, vendas e operadores permanecem intactos. A base não está publicada ou conectada aos botões do cardápio; comportamento e arquivos da interface permanecem preservados.
- Prova e validações: `%TEMP%/alvorada-checkout237-proof.json`. Tipos gerados pela ferramenta oficial, sem ativação das funções. Nenhuma mutação de dados remotos, staging, commit ou push.
- Próximo checkpoint 5.2C: conectar o fechamento à base, com feedback real de salvamento, tratamento de conflito/falha e saída segura. Copy de falha perguntada ao usuário e ainda não implementada. Edição rural pelo gerente exige contexto autenticado próprio no checkpoint correspondente. Enviar pedido continua desabilitado até concluir as dependências de cotação, sacola e gravação da solicitação.

## Controle da etapa 5 — checkpoint 5.2C

- DEC-CATALOGO-238: aprovação literal “implemente”; conexão do fechamento à base própria Matriz e ativação somente no backend local do preview. Fontes da DEC-CATALOGO-237 e esquema operacional anterior preservados.
- 5.2C.1: consulta própria ao iniciar o fechamento, recuperando contato/endereço/seleção/condição rural. Reabertura conserva a edição pendente; cadastro inicial segue independente.
- 5.2C.2: Salvar e selecionar endereço aguardam resposta; Continuar grava contato/destino antes de avançar. Confirmação “Dados salvos!” somente após o servidor. Credencial persistida antes da primeira chamada e ID estável de endereço ao repetir.
- 5.2C.3: falha conserva preenchimento/editor e bloqueio impede concorrência. Resposta perdida repetida não duplica contexto/endereço/evento. Copy aprovada na conversa: “Não foi possível salvar. Tente novamente.”
- 5.2C.4: versão antiga conserva edição e recusa sobrescrita. Copy aprovada: “Cadastro atualizado em outra aba. Revise seus dados.” Ação canônica Editar carrega a versão atual somente após escolha explícita.
- 5.2C.5: Sair revoga antes de limpar dados locais/memória; falha mantém o vínculo; saída em outra aba também limpa memória privada. Sacola preservada.
- Ativação: backend local 3210, confirmado pelo desktop 5173 e mobile 5174; 43 hashes de módulos conferidos e consulta própria ativa sem escrita de dados. Configuração/URLs mantêm hashes originais. A remoção incidental de linha pela primeira CLI de debug foi detectada e restaurada integralmente antes da ativação, conforme a evidência.
- Validações: 210 testes únicos; 101 testes repetidos após as mensagens escolhidas; TypeScript/build, lint, formatação, guards e preview responsive. Os 1.212 arquivos protegidos, fontes anteriores, HEAD/branch/staging e estilos existentes foram preservados. Prova `%TEMP%/alvorada-checkout238-proof.json`.
- Limites: Enviar pedido ainda desabilitado; nenhum pedido/venda/recebimento/preparo, migração de cliente operacional, integração de pagamento online ou ajuste da Filial. Próximo checkpoint: contexto dos colaboradores e edição rural gerencial auditável; cotação/sacola/solicitação vêm na sequência. Sem staging, commit ou push Git.

## Atualização vigente — DEC-CATALOGO-245

A tabela inicial acima registra o estado histórico do primeiro plano. A etapa 5 chegou ao checkpoint **5.6 concluído**, conforme Fechamento-Etapa-5-Envio-Confiavel.md (DEC-CATALOGO-244). A etapa 6 iniciou pelo **6.1 concluído: base privada de leitura** para histórico, eventos reais e recepção da Matriz; contrato, sequência 6.1–6.5, validações e limites estão em Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md.

A orientação aprovada acrescenta acompanhamento/histórico ao catálogo conforme cada etapa operacional for implementada. Primeira atualização posterior ao envio somente no início real do preparo; mensagens internas ficam em checkpoint separado. A base 6.1 ainda não conecta novas telas ou aceita/libera pedidos. Próximo: 6.2, Meus pedidos e recepção do Atendimento. Etapas 7–12, operações da Filial, pagamentos presenciais, observações gerenciais e demais decisões permanecem preservadas.

## Atualização vigente — DEC-CATALOGO-246/247

Checkpoint **6.2 concluído**: Meus pedidos conectado ao histórico próprio paginado, detalhe imutável e eventos reais; aba Pedidos do Atendimento conectada à fila privada da Matriz, com resumo/detalhe e autorização real. As telas consultam as cinco consultas 6.1 e a leitura do recibo 5.6, sem alterar transação, sacola, tentativa pendente ou dados antigos. No estado atual há somente Pedido enviado; aceite não será confundido com início do preparo ou recebimento.

DEC-CATALOGO-246 atende aos dois screenshots: Campos obrigatórios sob Fechar pedido e Endereço sem rótulo visual repetido, preservando asterisco/acessibilidade/regras. DEC-CATALOGO-247 registra a autorização de continuar o checkpoint. Detalhes, evidências, 751 testes/45 arquivos, build/lint/guard:all, preservação de 44 tabelas/500 registros e limites estão no checkpoint 6.2 de Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md. Sem staging, commit ou push.

Próximo **6.3: conferência e aceite do atendente**, vínculo operacional e rota por item conforme homologação anterior. Preparo, recebimento, entrega/retirada, indicador de novidades e chat seguem nos recortes correspondentes. Filial, cadastros, configurações, catálogo e etapas 7–12 permanecem preservados.

## Atualização vigente — DEC-CATALOGO-248

Checkpoint **6.3 concluído**: Atendimento da Matriz confere e aceita com sessão real, versão e revalidação comercial. Destinos homologados pelo usuário: Cozinha para pizzas/lanches/porções/caldos/sucos; Atendimento/separação para padaria/bebidas prontas/conveniência. Um único pedido operacional privado por solicitação, snapshot integral preservado, ator/horário/versão/destinos auditados. Preço ou disponibilidade divergente bloqueia com **Pedido alterado. Revise antes de aceitar.** Aceite não inicia preparo, informa recebimento ou cria venda; cliente permanece em Pedido enviado até início real.

Detalhes e limites, 792 testes/47 arquivos, build/lint/guard:all, preservação de 1.272 arquivos e 44 tabelas/500 registros, duas tabelas privadas novas e ativação somente no backend local estão no checkpoint 6.3 de Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md. Negociação de alteração, recusa/cancelamento, financeiro, entrega, avisos não lidos e mensagens mantêm seus checkpoints. Sem staging, commit ou push.

Próximo **6.4: início, andamento e conclusão reais do preparo/separação**, por setor autorizado. Todos os itens devem ser considerados para a conclusão global; a primeira atualização posterior ao envio acontece somente no início efetivo do preparo. Catálogo, unidades, cadastros/configurações e regras anteriores preservados.

## Continuidade — DEC-CATALOGO-249

Checkpoint **6.4 concluído**: Produção no menu da equipe; Separação em Pedidos no Atendimento. Fila compartilhada por setor, ações reais por item, início obrigatório antes da conclusão, continuidade por outro colaborador autorizado e auditoria de ator/perfil/modo/Matriz/origem/estado/versão/horário. Consultas/ações revalidam credencial e mostram somente o recorte do setor; cozinha não recebe contato, endereço ou valores financeiros. Composição/metades/retiradas/adicionais/borda/observação e recibos/aceite anteriores permanecem preservados.

Cliente recebe Em preparo no início real da cozinha; em pedido sem cozinha, no início real da separação conforme resposta aprovada. Pronto/Pronto para retirada exigem todos os itens de cozinha e separação concluídos. Eventos reais alimentam histórico e linha do tempo; preparo continua separado de entrega física e recebimento.

Validação: 835 testes/49 arquivos, build, lint, typecheck e guard:all. Preservação de 1.275 arquivos protegidos, configurações, 46 tabelas anteriores/500 registros e contratos antigos. Ativação somente local e previews desktop/mobile conferidos com dados fictícios isolados. Evidências: %TEMP%/alvorada-preparation249-proof.json e arquivos do mesmo prefixo. Sem staging, commit ou push.

Próximo **6.5: indicador de atualizações no catálogo e continuidade com entrega/retirada**, preservando as responsabilidades distintas das etapas 7–10.


## Ajuste de navegação — DEC-CATALOGO-250

Após o checkpoint 6.4, o usuário aprovou oito pontos para uma área própria Catálogo: atalho com livro aberto, Atendimento secundário no gerente Matriz, módulo Cardápio conectado, Pedidos e Separação sem conversas demonstrativas, contador privado de pendentes reais e Ver cardápio em outra aba. Reutilizar conferência/aceite e trabalho por item, hierarquia e componentes canônicos. Não apagar/resetar registros ou módulos legados. Outras unidades permanecem fora do recebimento online.

Este ajuste não conclui 6.5: indicador de atualizações não lidas do cliente e continuidade de entrega/retirada seguem o checklist aprovado. Fonte: DEC-CATALOGO-250-fonte.md.

Oito pontos concluídos: área interna Catálogo com BookOpen, Pedidos/Separação, contador privado real e Ver cardápio em outra aba, reutilizando recebimento/aceite/trabalho por item e componentes canônicos. Atendimento legado secundário no gerente Matriz, módulo da equipe conectado, Filial/dados/configurações preservados. Nenhuma exclusão/reset comercial.

Validações: **872 testes/52 arquivos**, TypeScript/build/lint/guard:all; 37 testes novos e anteriores intactos. Prazo de teste ampliado apenas no comando da regressão final por timeouts variáveis do fechamento. Ativação somente local, 75 módulos conferidos, 47 tabelas/502 registros preservados; 1.285 arquivos protegidos e duas configurações intactos. Previews desktop/mobile atualizados e sessão existente conferida sem novo login. Detalhes/evidências em DEC-CATALOGO-250-fonte.md e %TEMP%/alvorada-reception250-proof.json. Sem staging/commit/push. Próximo **6.5** mantido.


## Organizacao aprovada — DEC-CATALOGO-251

Cardápio nomeia apresentação/configuração; Delivery concentra recebimento e acompanhamento real da Matriz; Lista de preços apoia consulta e encaminhamento à Venda existente. Visões por etapa/modalidade usam o mesmo pedido e auditoria, sem alterar recibos, aceite ou produção. Entrega física, ocorrência, recebimento/prestação de contas e financeiro permanecem nos checkpoints próprios. Fonte/escopo/limites em DEC-CATALOGO-251-fonte.md.

Concluídos os acessos aprovados: **Cardápio** para configurações/apresentação, **Delivery** para Recebidos/Em preparo/Prontos/Entregas/Histórico e Separação, **Lista de preços** para produtos/opções confirmados e encaminhamento explícito à Venda existente. Consulta/seleção não abrem pedido nem gravam item; servidor resolve os preços, opções distintas não são reunidas. Filial e perfis da operação legada conservam seu caminho anterior. Nenhum estado de saída/entrega/pagamento foi inventado.

Validação: **902 testes/54 arquivos**, 30 testes novos, mais 10 testes do último ajuste de copy; TypeScript/build/lint/guard:all. Na rodada inicial com build/lint simultâneos, uma espera pela tela Pagamento falhou; passou isoladamente e na rodada completa exclusiva, sem modificar o fluxo ou testes protegidos. Aviso anterior de chunk permanece. Copy pública/Atendimento conferida por comparação exata; 18 declarações anteriores de tracking preservadas.

Backend local atualizado: 75 módulos, 74 núcleos anteriores idênticos e somente tracking com nova consulta de leitura. **47 tabelas/515 registros integralmente preservados**, sem novas tabelas, pedidos, vendas, logins ou operações comerciais de teste. 1.279 arquivos protegidos, duas configurações, schema, inventário, planos anteriores, decisões, HEAD/branch e staging vazio intactos. Desktop 5173 e mobile LAN 5174 conferidos; oito leituras privadas sem autorização recusadas. Sessão existente do gerente verificou configurações, preços/opções, encaminhamento sem atendimento automático, mesmo protocolo em Recebidos/Histórico, filas por etapa e Separação. Layout medido em 319/1280 px, abas de 44 px e sem excesso de largura; override restaurado. Captura final em %TEMP%/alvorada-delivery251-live-delivery.png; provas em %TEMP%/alvorada-delivery251-proof.json. Sem staging/commit/push. Próximo checkpoint **6.5** e etapas de entregador/recebimento/financeiro mantidos.
