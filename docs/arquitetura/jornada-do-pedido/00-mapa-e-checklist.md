# Mapa das telas do caminho do pedido

Revisão iniciada em 21/10/2026. DEC-CATALOGO-417 a 420. **01.01–01.03 e 00.01–00.03 validados, com implementação autorizada em DEC-CATALOGO-420 e implementados/verificados no preview. Aceite do resultado pendente. Próxima revisão: 01.04.**

O percurso será revisado pela ação que cada pessoa precisa realizar. O primeiro capítulo detalhado é [01 Entrada e Atendimento](01-entrada-atendimento.md), incluindo os avisos de pendência que interferem nessa etapa. As outras etapas estão inventariadas abaixo para manter o alcance visível e receber sua própria análise na sequência.

## Como acompanhar a revisão

- **00** reúne superfícies compartilhadas; **01 a 08** identificam as etapas. Exemplo: **00.02** é a ação Ciente; **01.07** é o aceite do pedido.
- O número identifica uma tela, formulário, diálogo ou ação com estado próprio. Grade/lista, origem do pedido, tema e permissões são variantes da mesma superfície.
- Os números permanecem fixos. Novos itens entram no fim da etapa, sem renumerar os anteriores.
- **Inventariado:** componente/caminho localizado. **Analisado:** situação e proposta registradas. **Validado:** usuário aprovou a proposta daquele ID. **Implementado:** alteração autorizada, executada e verificada. **Aceito:** usuário confirmou o resultado.
- Nesta versão, 01.01 e 00.01 a 00.03 estão Validados por DEC-CATALOGO-418 e 01.02 por DEC-CATALOGO-419. A 01.03 e a implementação do lote 01.01–01.03/00.01–00.03 foram autorizadas por DEC-CATALOGO-420. O lote está implementado e verificado para observação no mobile; nenhuma tela tem resultado Aceito ainda. As demais superfícies da etapa 01 têm análise inicial e as outras etapas estão inventariadas.
- Cada validação deve identificar os IDs e registrar a decisão. Aprovar este mapa não aprova automaticamente mudanças nas telas.

## Caminho principal e alternativas

```mermaid
flowchart TD
  A[01 Entrada e Atendimento] --> B[02 Preparo dos itens por setor]
  B --> C[03 Prontos e conferência do pedido]
  C -->|Entrega e entregador escolhido| D[04 Conferência e recebimento do entregador]
  D -->|Recebido| E[06 Saída, entrega e retorno]
  D -->|Não recebido| F[05 Correções]
  C -->|Problema na conferência| F
  F -->|Retorno de preparo necessário e autorizado| B
  F -->|Correção concluída| C
  C -->|Balcão ou mesa| G[Retirada ou serviço autorizado]
  A -. Pagamento conforme modalidade e estado .-> H[07 Financeiro]
  E --> H
  G --> H
  H -->|Critérios físicos e financeiros atendidos| I[08 Conclusão e histórico]
  J[00 Avisos e navegação compartilhados] -. Contexto de cada etapa .-> A
  J -. Contexto de cada etapa .-> F
```

O diagrama organiza a revisão; não cria novas etapas no sistema. Cozinha e separação de itens podem trabalhar conforme as rotas de cada item. Conferir o pedido inteiro, receber pelo entregador, servir/entregar ao cliente e registrar pagamento são fatos diferentes. O financeiro pode ser consultado ou utilizado antes do fim físico conforme as regras existentes.

## Entradas que precisam convergir

| Entrada                 | Caminho atual localizado                                                    | Ponto de convergência a avaliar                                                     |
| ----------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Solicitação do catálogo | Atendimento → Recebidos → Aceitar                                           | Aceite cria ordem operacional e rotas por item; não equivale a preparo concluído.   |
| Atendimento manual/PDV  | Novo pedido → cliente/canal/modalidade → itens/sacola → revisão/confirmação | Pedido registrado segue preparo/conferência conforme modalidade.                    |
| Balcão e mesas          | Presencial; balcão, mesas, comandas e rodadas                               | Reaproveita preparo/conferência; mesa/balcão não exigem recebimento por entregador. |
| Encomendas              | A confirmar, Agendadas, Em preparo, Prontas, Concluídas ou Canceladas       | Preservar agendamento e integrar ao percurso operacional no momento correto.        |
| Conversas               | Tela Conversas e conversa vinculada ao pedido                               | Mensagem e leitura não equivalem a criar, aceitar ou concluir um pedido.            |

Os valores WhatsApp, iFood, Telefone, Aplicativo, Totem e Garçom no seletor de canal do PDV são classificações de origem. A presença do valor não comprova integração externa automática. Na navegação atual, o componente padrão de Conversas usa o inbox nativo. ManualWhatsAppPanel e a recepção demonstrativa antiga existem no código, mas não foram encontrados como destino ativo em App.tsx; não são tratados aqui como telas atuais de produção.

## Inventário numerado

### 00 Avisos e controles compartilhados

| ID    | Superfície a revisar                                   | Onde aparece ou condição                                                              |
| ----- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| 00.01 | Aviso Pendências para sua atenção                      | Aviso global de chegada; print do usuário; exibição atual restrita à gerência em `/`. |
| 00.02 | Ciente/Entendi, sucesso e erro                         | Ciência do aviso; **falha confirmada no aviso de correção**.                          |
| 00.03 | Abrir correção, Abrir pedido, Ver resposta             | Saída do aviso para o tratamento contextual.                                          |
| 00.04 | Central de Atenção e lista de mensagens/pendências     | Consulta, unidade, filtros e seleção de uma entrada.                                  |
| 00.05 | Detalhe administrativo, resposta e encaminhamento      | Entrada aberta pela Central, com destinatário e resultado.                            |
| 00.06 | Seleção de etapa/setor e navegação Anterior/Próxima    | Cabeçalho, contadores, indicadores de atualização e rodapé.                           |
| 00.07 | Busca, filtros, ordenação, grade/lista e paginação     | Conferir chegada e número no menu das filas elegíveis, incluindo Recebidos e Em preparo com fichas do Catálogo e do PDV intercaladas, as listas de Presencial e as filas por etapa de Encomendas. Conferir Mais perto da loja na Entrega da Matriz com destinos aprovados, fichas sem ponto no fim e Carregar mais após a última ficha. Validar perfil, unidade, prazos em Agendadas e agrupamentos do Acerto. DEC-CATALOGO-690. |
| 00.08 | Carregamento, vazio, erro, sessão e acesso negado      | Estados comuns que alteram a ação disponível.                                         |
| 00.09 | Foto pela câmera e revisão                             | Compositor de motivo/problema/solução.                                                |
| 00.10 | Vídeo, contador, parada em 60 segundos e revisão       | Mesmo compositor; permissão/dispositivo/erro.                                         |
| 00.11 | Gravação, parada e reprodução de áudio                 | Mesmo compositor; validação do motivo.                                                |
| 00.12 | Clipe e seleção de mídias existentes                   | Arquivos válidos/inválidos, limite e falha de seleção.                                |
| 00.13 | Prévia, nome, reprodução, download e remoção de anexos | Rascunho versus mídia já persistida; acesso privado.                                  |
| 00.14 | Salvar, confirmar, sucesso, falha e teclado mobile     | Ação visível ao escrever; prevenção de envio repetido e preservação do rascunho.      |
| 00.15 | Confirmação de transferência da etapa                 | Aviso central para o executor, OK, X e leitura por seis segundos. Conferir origem vazia ou com pedidos, destino permitido ou restrito, foco e ficha única na posição da fila. DEC-CATALOGO-690. |

Fontes: AdministrativeArrivalNotice, AttentionCenterPanel, AdministrativeInbox, OperationalQueuePicker, OperationalStageFooter, ReasonMedia, useReasonMedia e componentes de feedback.

### 01 Entrada e Atendimento

**Análise inicial disponível em [01 Entrada e Atendimento](01-entrada-atendimento.md).**

| ID    | Superfície a revisar                           | Condição                                                            |
| ----- | ---------------------------------------------- | ------------------------------------------------------------------- |
| 01.01 | Lista Recebidos e identificação do setor atual | Entrada do catálogo em Atendimento/Recebidos; DEC-CATALOGO-420.     |
| 01.02 | Cartão resumido do pedido                      | Cliente, número, horário, quantidade, total, ferramentas e CTA.     |
| 01.03 | Pedido expandido e detalhes dos itens          | Observações, tamanho, adicionais, retiradas e valores.              |
| 01.04 | Contato/conversa vinculada ao pedido           | Leitura, resposta e retorno ao mesmo pedido.                        |
| 01.05 | Entrega ou retirada no cartão                  | Destino, endereço e modalidade.                                     |
| 01.06 | Forma de pagamento no cartão                   | Preferência/modalidade; distinguir de valor recebido.               |
| 01.07 | Aceitar ou Revisar                             | Critérios que liberam o aceite e destinos por item.                 |
| 01.08 | Pedido alterado e revisão necessária           | Revisão atual antes de aceitar ou atuar.                            |
| 01.09 | Aceitando, aceito, erro e repetição            | Feedback e localização do pedido depois do aceite.                  |
| 01.10 | Impressão preliminar e após aceite             | Janela da ficha, bloqueio de popup, repetição e histórico.          |
| 01.11 | Histórico do pedido                            | Eventos e retorno à ação principal.                                 |
| 01.12 | Alterar pedido/adicionar/editar produto        | Editor comercial canônico e suas permissões.                        |
| 01.13 | Alterar entrega/endereço                       | Diálogo de modalidade, endereço e salvamento.                       |
| 01.14 | Alterar forma de pagamento                     | Diálogo, validações e salvamento.                                   |
| 01.15 | Cancelar ou solicitar cancelamento             | Motivo, confirmação, autorização, resultado e desistência.          |
| 01.16 | Novo pedido manual                             | Canal, modalidade, observação, cliente e Abrir pedido.              |
| 01.17 | Localizar/cadastrar/selecionar cliente         | Estados do CustomerPicker, inclusive consumidor geral e restrições. |
| 01.18 | Escolher e configurar produto                  | Categorias, busca, produto, pizza, opcionais e edição.              |
| 01.19 | Sacola e exclusão de item                      | Quantidade, edição, excluir/confirmar e retorno ao catálogo.        |
| 01.20 | Dados de entrega do pedido manual              | Cliente, contato, endereço e confirmação.                           |
| 01.21 | Revisar e confirmar pedido manual              | Resumo, mudança de preço/revisão, sucesso e erro.                   |
| 01.22 | Entrada por mesa/comanda/rodada                | Abrir mesa/comanda, detalhes e acréscimos.                          |
| 01.23 | Entrada por encomenda/agendamento              | A confirmar, Agendadas, prazo, detalhes e confirmação.              |
| 01.24 | Visão do cliente após enviar solicitação       | Confirmação, detalhes, histórico e acompanhamento público.          |
| 01.25 | Lista geral de Conversas                       | Entrada sem perder o vínculo com cliente/pedido.                    |
| 01.26 | Todos os pedidos e Histórico                   | Consulta transversal, distinta da fila de ação atual.               |

### 02 Preparo e separação dos itens

| ID    | Superfície inventariada                              | Variação ou vínculo                                        |
| ----- | ---------------------------------------------------- | ---------------------------------------------------------- |
| 02.01 | Fila da Cozinha/Produção                             | Catálogo e presencial.                                     |
| 02.02 | Fila de separação dos itens                          | Setor Atendimento e postos atribuídos.                     |
| 02.03 | Pedido e ficha de cada item                          | Receita, observações, quantidade e personalização.         |
| 02.04 | Iniciar preparo                                      | Estado anterior, ação em processamento e falha.            |
| 02.05 | Concluir preparo                                     | Confirmação física por item e impedimentos.                |
| 02.06 | Andamento parcial de pedido com vários itens/setores | O que já foi feito e o que ainda bloqueia Prontos.         |
| 02.07 | Retornar preparo de item                             | Item, motivo, setor e autorização canônicos.               |
| 02.08 | Item que voltou por correção                         | Origem física e responsável pela correção; vínculo com 05. |
| 02.09 | Histórico, comunicação e impressão do preparo        | Reutiliza 00 e 01.10/01.11.                                |

Fontes: production/page, CatalogWorkPanel, PresencialWorkPanel, OrderPreparationControl, ItemPreparationReturn e retornos canônicos.

### 03 Prontos e conferência do pedido

| ID    | Superfície inventariada                   | Variação ou vínculo                                   |
| ----- | ----------------------------------------- | ----------------------------------------------------- |
| 03.01 | Fila Prontos                              | Origem catálogo/presencial e pedido completo.         |
| 03.02 | Itens para conferência do pedido inteiro  | Detalhes antes da confirmação.                        |
| 03.03 | Pedido conferido e confirmação Sim/Não    | Revisão atual e responsável autorizado.               |
| 03.04 | Problema na conferência                   | Item, motivo, mídias, setor/posto e retorno.          |
| 03.05 | Escolher entregador                       | Entrega, após conferência atual, antes de encaminhar. |
| 03.06 | Trocar a escolha antes do encaminhamento  | Responsável atual e autorização.                      |
| 03.07 | Encaminhar à entrega                      | Elegibilidade, revisão/versão da escolha e sucesso.   |
| 03.08 | Pronto para retirada ou para servir       | Alternativas sem entregador.                          |
| 03.09 | Designar conferidor e configuração padrão | Gerência versus conferidor do pedido.                 |
| 03.10 | Histórico e resultado da conferência      | Preparado, conferido e liberado como fatos distintos. |

Fontes: ServiceJourneyQueue, OrderConferenceBoard, ConferenceResponsibility, CourierAssignment e fulfillment.

### 04 Conferência e recebimento pelo entregador

| ID    | Superfície inventariada                            | Variação ou vínculo                                      |
| ----- | -------------------------------------------------- | -------------------------------------------------------- |
| 04.01 | Pedidos atribuídos ao entregador                   | Estado atual e limites de acesso.                        |
| 04.02 | Conferir itens e registrar Conferido               | Conferência não confirma recebimento.                    |
| 04.03 | Escolher Recebido ou Não recebido                  | Ação após Conferido.                                     |
| 04.04 | Formulário Não recebido                            | Item, motivo, setor/posto, retorno e mídias 00.09–00.13. |
| 04.05 | Salvar recusa e feedback                           | Validação, operação repetida, erro e rascunho.           |
| 04.06 | Pendência já recusada                              | Motivo, anexos, destino e ação de acompanhamento.        |
| 04.07 | Alteração autorizada do entregador                 | Responsável já existente e estado permitido.             |
| 04.08 | Pedido alterado/cancelado ou revisão desatualizada | Bloqueio e atualização segura.                           |

Fontes: DispatchPage, DispatchPanel, DispatchReceiptControl, dispatch e reasonMedia.

### 05 Correções e nova conferência

| ID    | Superfície inventariada                     | Variação ou vínculo                                             |
| ----- | ------------------------------------------- | --------------------------------------------------------------- |
| 05.01 | Correções do setor                          | Lista e abertura do pedido exato.                               |
| 05.02 | Item/motivo/mídias e setor responsável      | Destino da correção e posto.                                    |
| 05.03 | Aguardando autorização de retorno           | Pedido pendente de decisão gerencial.                           |
| 05.04 | Autorizar retorno e confirmação             | Etapa física afetada e autorização atual.                       |
| 05.05 | Retorno indisponível                        | Bloqueio e próximo tratamento autorizado.                       |
| 05.06 | Aguardando preparo                          | Vínculo com a fila física 02.08.                                |
| 05.07 | Em correção e ação Corrigido                | Condições para habilitar a ação.                                |
| 05.08 | Diálogo Correção concluída                  | Confirmar, desistir, erro e sucesso.                            |
| 05.09 | Item alterado ou correção invalidada        | Revisão necessária e atuação da gerência.                       |
| 05.10 | Aguardando nova conferência                 | Retorno a 03; Corrigido não recebe/libera o pedido.             |
| 05.11 | Nova liberação e nova decisão do entregador | Retorno a 04, sem reaproveitar recebimento da revisão anterior. |

Fontes: OrderCorrectionQueue, OrderCorrectionActions, conferenceCorrections, returns e fulfillment. **Questão reservada a esta etapa:** distinguir setor que resolve o problema de etapa de preparo que realmente precisa voltar.

### 06 Saída e entrega ao cliente

| ID    | Superfície inventariada                                  | Variação ou vínculo                                |
| ----- | -------------------------------------------------------- | -------------------------------------------------- |
| 06.01 | Sair para entrega                                        | Pedido recebido e elegível.                        |
| 06.02 | Em rota e consulta do pedido/endereço                    | Dados úteis ao entregador.                         |
| 06.03 | Confirmar entrega ao cliente                             | Fato físico e feedback.                            |
| 06.04 | Problema durante o percurso                              | Motivo e mídias canônicos.                         |
| 06.05 | Solução do problema                                      | Validação e preservação das evidências.            |
| 06.06 | Cheguei à loja/retorno da saída                          | Saída com um ou vários pedidos e pendências.       |
| 06.07 | Retorno de pedido cancelado                              | Tratamento autorizado e conferência.               |
| 06.08 | Alerta de recebimento pendente e entrada por notificação | Contexto, posse, revisão e dispositivo de entrega. |

Fontes: DispatchPanel, DeliveryPushLanding, DeliveryPushSettings, dispatch e notificações de entrega.

### 07 Financeiro e encerramento

| ID    | Superfície inventariada             | Variação ou vínculo                               |
| ----- | ----------------------------------- | ------------------------------------------------- |
| 07.01 | Fila A receber                      | Cliente, valor, modalidade e etapa física.        |
| 07.02 | Pagamento e formas recebidas        | Dinheiro, cartão, Pix e combinações autorizadas.  |
| 07.03 | Dinheiro, valor entregue e troco    | Validação de valores.                             |
| 07.04 | Equipamento/terminal e referências  | Condições da forma selecionada.                   |
| 07.05 | Conferência financeira              | Valores apresentados versus esperados.            |
| 07.06 | Prestar contas                      | Entregador, fundos e diferenças. Conferir escala semanal e diária, exceção na data e acerto proporcional por pessoa. DEC-CATALOGO-691. |
| 07.07 | Pendências para conclusão           | Critérios físicos e financeiros ainda abertos.    |
| 07.08 | Comandas e divisão de conta         | Mesa, participantes e consumo.                    |
| 07.09 | Devoluções/reembolso e conferência  | Motivo, autorização, execução e resultado.        |
| 07.10 | Finalizados e histórico financeiro  | Evidências e consulta.                            |
| 07.11 | Sessão/abertura/fechamento de caixa | Dependência do recebimento; detalhar com o Caixa. |

Fontes: FinanceQueue (A receber, Conferência, Prestar contas, Finalizados, Comandas, Pendências), PaymentControl, RefundsPanel e caixa/page. Nenhuma ação financeira será executada por esta auditoria.

### 08 Conclusão e consultas

| ID    | Superfície inventariada                   | Variação ou vínculo                                                         |
| ----- | ----------------------------------------- | --------------------------------------------------------------------------- |
| 08.01 | Concluídos do catálogo/Delivery           | Definição factual de conclusão.                                             |
| 08.02 | Concluídos/serviço de balcão e mesa       | Modalidade e rodada/comanda.                                                |
| 08.03 | Encomendas concluídas ou canceladas       | Agendamento e resultado.                                                    |
| 08.04 | Histórico completo do pedido              | Autores, horários, correções, anexos e financeiro.                          |
| 08.05 | Pedido cancelado e solicitações pendentes | Resultado, autorizações e devoluções relacionadas.                          |
| 08.06 | Reabrir/retornar etapa quando permitido   | Autorização e consequência explícita; nunca desfazer fatos por alternância. |

Fontes: ServiceJourneyQueue, presencial/page, encomendas/page, OrderActionsMenu, OrderHistoryPrelude e timelines canônicas.

## Matriz a aplicar a cada ID

| Dimensão          | Variações necessárias                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| Quem atua         | Gerência, atendente, conferidor designado, setor/posto e entregador atribuído, conforme autorização existente. |
| Modalidade/origem | Catálogo, pedido manual, balcão, mesa/rodada, entrega e encomenda, quando aplicável.                           |
| Situação          | Inicial, ação disponível, bloqueada, em processamento, sucesso, falha, conteúdo alterado e repetição.          |
| Navegação         | Abrir, fechar/cancelar, voltar, mudar etapa, abrir aviso e retornar ao mesmo contexto.                         |
| Mobile            | Grade/lista, dia/noite, teclado aberto, rolagem, área clicável e CTA visível.                                  |
| Conteúdo          | Um/vários itens, nome longo, observações, sem/com mídias e estados sem dados.                                  |

Cada tela será avaliada por seis perguntas: quem age; o que precisa ver; qual a ação principal; o que bloqueia; para onde vai; como sabe que funcionou. Campos e decisões opcionais devem aparecer conforme o caso concreto.

## Fila de validação

| Ordem | Itens                                                                  | Estado atual                                                                       |
| ----- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1     | 01.01 lista Recebidos e 00.01–00.03 avisos que aparecem sobre as filas | Implementados em DEC-CATALOGO-420; avisos enxugados em DEC-CATALOGO-421 para observação. |
| 2     | 01.02–01.11 cartão, revisão, aceite, feedback, impressão e histórico   | 01.02/01.03 implementados/verificados em DEC-CATALOGO-420; revisar 01.04 a seguir. |
| 3     | 01.12–01.26 edições, criação manual e entradas condicionais            | Dependências mapeadas; confirmar a experiência real de cada entrada.               |
| 4     | 02 Preparo                                                             | Inventariado; detalhar depois da etapa 01.                                         |
| 5     | 03 Prontos                                                             | Inventariado.                                                                      |
| 6     | 04 Recebimento do entregador                                           | Inventariado.                                                                      |
| 7     | 05 Correções                                                           | Componentes compartilhados ajustados em DEC-CATALOGO-421; revisão integral da etapa pendente. |
| 8     | 06 Percurso                                                            | Inventariado.                                                                      |
| 9     | 07 Financeiro                                                          | Inventariado.                                                                      |
| 10    | 08 Conclusão                                                           | Inventariado.                                                                      |

O registro de validação está no capítulo de Entrada/Atendimento. O lote 01.01–01.03/00.01–00.03 aguarda a observação e o aceite do resultado no aparelho. O próximo checkpoint de revisão é 01.04; sua proposta precisa ser apresentada e validada antes de implementar. Validar uma proposta não registra implementação nem aceite do resultado.

## Ajuste complementar aprovado — DEC-CATALOGO-421

Pendência em uma frase (“A corrigir: motivo”), cliente antes do protocolo e histórico existente pelos três pontos, sem busca nem ciência automática. O compositor canônico reúne texto/mídias com contorno suave e motivos rápidos/Outro. A correção é dirigida à autoria factual da tarefa, usando disponibilidade e substitutos por posto registrados pela gerência; a folha de ponto será uma integração futura. Preservados retorno autorizado, Corrigido e nova conferência. O ajuste dos componentes equivalentes não valida por antecipação os demais checkpoints. Resultado e verificações em [421-validacao.md](../decisoes/421-validacao.md).

## Entrada e solicitações imediatas — DEC-CATALOGO-422

A entrada deixa de exibir uma caixa sobreposta de novidades rotineiras. O acesso voluntário às tarefas é discreto e seu disparador some enquanto o diálogo está aberto. Motivos de correção iguais no mesmo pedido são resumidos na apresentação, preservando as correções originais e a seleção no fluxo canônico. Comunicados rotineiros ficam acessíveis no histórico existente sem ciência automática.

Autorizações factualmente pendentes possuem faixa imediata com solicitante, assunto, contador e Analisar. O controle de decisão existente continua responsável por valores, motivos, acesso e versão. A vibração é prioritária e o aviso nativo conserva a configuração sonora do celular; ambos dependem do suporte e permissão do navegador, com a página conectada. Não há reprodução contínua nem aprovação pela notificação. O ajuste não valida os próximos checkpoints. Evidências e limites em [422-validacao.md](../decisoes/422-validacao.md).

## Painel Lista livre — DEC-CATALOGO-423

Aplicar a referência visual aprovada: setores abertos sobre superfície neutra, cor em título/ícone e etapas sem caixas internas. Lista inicial com Delivery aberto e Grade opcional. Pendências reúne pedidos e solicitações administrativas em acessos com contagens de unidades distintas, sem total agregado nem faixa rotineira acima do cabeçalho. Sino destaca autorizações factuais. Histórico e fluxos autorizados permanecem canônicos. O resultado no aparelho e os próximos checkpoints continuam sujeitos à avaliação própria. Evidências em [423-validacao.md](../decisoes/423-validacao.md).

## Grade e identificação das pendências — DEC-CATALOGO-424

Grade acrescenta contorno neutro por setor; Lista permanece livre. Pendências identifica operação do pedido e setor de correção por dados estruturados. O aviso de recebimento pendente passa a projetar cliente/protocolo, seguindo a identificação já aprovada. Ciência continua distinta de recebimento. Verificação e limites em [424-validacao.md](../decisoes/424-validacao.md); sem aceite antecipado dos próximos checkpoints.
