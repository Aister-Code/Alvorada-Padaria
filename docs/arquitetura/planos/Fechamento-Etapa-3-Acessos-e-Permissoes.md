# Fechamento — etapa 3: acessos e permissões

Fonte da tarefa: `DEC-CATALOGO-227`. Base: estrutura da etapa 2 aprovada pelo usuário, MOP e recebimento assistido da MHO. Situação: matriz aprovada pelo usuário na `DEC-CATALOGO-229`. As permissões descritas não estão implementadas por este documento; o acesso atual do sistema permanece preservado.

## 1. Regra de autorização

Toda consulta e execução do novo fechamento deve validar no servidor: identidade legítima, operador ativo quando aplicável, perfil base, modo autorizado, unidade atual, ação solicitada e vínculo com o registro. O contexto não pode ser escolhido apenas pelos campos enviados pelo navegador.

Perfil não muda por trocar de modo. Gerente em modo Caixa continua identificado como gerente, com a ação auditada em modo Caixa. Troca de unidade não libera outra unidade fora da autorização do operador. Apenas ocultar um botão não protege uma consulta ou mutação.

O catálogo online inicial pertence à Matriz. A Filial mantém seus dados e operações existentes, sem receber pedidos online até a expansão aprovada. As chaves reais/legadas serão resolvidas explicitamente antes de gravar pedidos, sem renomear cadastros antigos automaticamente.

## 2. Matriz por perfil

| Perfil/contexto | Dados necessários | Pode executar na proposta | Limites |
| --- | --- | --- | --- |
| Visitante | Catálogo e configurações públicas de apresentação. | Navegar e montar sacola. | Não consulta clientes, endereços privados ou pedidos por telefone/ID. |
| Cliente em contexto próprio | Seu contato, seus endereços, rascunho e andamento de seus pedidos. | Editar rascunho/contato/endereço próprio, escolher destino, enviar solicitação e solicitar correção conforme estado. | Não aceita pedido, libera preparo, informa recebimento de colaborador, altera preço/frete ou vê dados de outro cliente. |
| Atendimento | Solicitações/pedidos da unidade autorizada, contato e destino necessários, composição, totais e pendências. | Conferir/aceitar, corrigir dentro do estado permitido, comunicar alterações, atribuir/transferir trabalho e registrar informação de recebimento assistido para Caixa. | Não fecha venda, confirma crédito bancário ou configura frete; informar pagamento não é receber dinheiro como Caixa. |
| Produção/Separação autorizada | Itens da rota/setor, quantidades, metades, retiradas, adicionais, observações e prazo operacional. | Assumir/preparar/separar/conferir conforme atribuição e registrar ocorrência do item. | Não recebe pagamento, muda total/frete ou consulta cadastro completo de clientes. Separação é função da rota, não novo perfil criado nesta etapa. |
| Delivery/Entregador | Entregas atribuídas/transferidas legitimamente a ele, contato, destino, valor a cobrar, forma e troco. | Aceitar transferência destinada a ele, registrar saída, entrega, recebimento assistido e problema; apresentar prestação de contas própria. | Não altera pedido base, frete/preço, atribui pedidos a outro entregador, confere seu próprio acerto como Caixa ou fecha venda. |
| Caixa | Pedidos e recebimentos da unidade necessários à cobrança/conferência, forma/valor, transações, troco e prestação de contas. | Receber no balcão em contexto autorizado, registrar retirada quando autorizado no modo balcão, conferir recebimento/acerto, registrar divergência e fechar uma venda. | Não aceita pedidos online como Atendimento, opera preparo/entrega, configura frete ou concede exceção sem política aprovada. |
| Gerente | Operação, configurações e auditoria das unidades autorizadas. | Configurar frete no modo Gerência, atribuir responsabilidades, tratar exceções aprovadas e assumir modos operacionais permitidos. | Ação operacional exige modo correspondente; não apaga histórico, altera total confirmado silenciosamente ou obtém acesso financeiro só por mudar um campo no navegador. |
| Estoque | Itens/insumos e informações da própria unidade necessárias ao seu fluxo. | Consultar efeitos e tratar tarefas de estoque dentro da matriz existente. | Não acessa contatos/endereços sem necessidade, recebe pagamentos ou altera fechamento. Regras de consumo/devolução não são criadas nesta etapa. |
| Financeiro | Vendas/recebimentos conferidos, referências, diferenças e informações necessárias à conciliação da unidade. | Consultar/analisar e encaminhar divergências segundo a matriz existente e etapa 11. | Não recebe pagamento nem fecha venda como Caixa por padrão; não muda catálogo/frete ou consulta endereços sem finalidade operacional autorizada. |
| Administração/Suporte | Configuração técnica e auditoria necessárias à autorização concedida. | Administrar conforme a matriz existente e autorização formal. | Não opera loja automaticamente como gerente/caixa/entregador. Conta administrativa do provedor e operador da loja não são a mesma identidade. |

Os perfis Estoque/Financeiro/Administração não ganham novas funcionalidades nessa tarefa. Não mudar menus ou cadastros existentes apenas para refletir esta tabela. Todas as extensões precisam de contrato de implementação próprio.

## 3. Matriz das ações principais

| Ação | Executor/contexto proposto | Autoridade e escopo |
| --- | --- | --- |
| Consultar/editar dados próprios do cliente | Cliente em contexto próprio. | Vínculo validado no servidor; cadastro de terceiro não pode ser recuperado só pelo telefone. |
| Consultar contato/destino para atender | Atendimento ou gerente em modo Atendimento. | Pedido/cliente na unidade autorizada e necessidade operacional. |
| Enviar solicitação | Cliente, ou Atendimento em operação assistida explicitamente identificada. | Origem e ator reais; não simular um operador para envio público. |
| Aceitar solicitação do catálogo | Atendimento ou gerente em modo Atendimento. | Unidade Matriz, versão confirmada, estado permitido, validação de disponibilidade/valor. |
| Atualizar preparo/separação | Colaborador autorizado na rota/setor. | Somente itens atribuídos/permitidos; conferência global depende da rota homologada na etapa 6. |
| Atribuir/transferir entrega | Atendimento ou gerente no modo autorizado. | Destino Delivery autorizado na mesma unidade, transferência registrada. |
| Registrar saída/entrega | Entregador vinculado, ou gerente atuando no modo Delivery. | Pedido pronto/estado permitido e atribuição legítima. |
| Informar recebimento na entrega | Entregador vinculado, ou gerente no modo Delivery. | Valor/forma efetiva, autoria e horário; pendência para Caixa. |
| Informar recebimento assistido no atendimento | Atendimento ou gerente nesse modo. | Informar o ocorrido; não conferir como Caixa nem marcar venda finalizada. |
| Receber e conferir no balcão | Caixa ou gerente em modo Caixa; retirada conforme autorização de balcão. | Pedido da unidade, valor/forma reais, estado e conferência. |
| Registrar ocorrência | Cliente solicita atendimento; colaborador registra nos contextos autorizados. | Escopo próprio/atribuído; encaminhamento ao responsável, sem modificar preço/status não informado. |
| Apresentar prestação de contas | Entregador responsável. | Seus recebimentos/fundo de troco vinculados, sem registrar autoaprovação do acerto. |
| Conferir prestação e recebimentos | Caixa ou gerente em modo Caixa. | Unidade, registros e diferenças; vínculo com conferência e eventual venda. |
| Configurar frete/critério de distância | Gerente em modo Gerência. | Unidade autorizada, versão da regra, valores e motivo da alteração. |
| Autorizar exceção de frete/preço/cancelamento | Gerente, segundo política a homologar. | Motivo e efeito auditados; comunicar/reconfirmar total com cliente quando afetar o combinado. |
| Consultar dados financeiros | Financeiro, Caixa ou gerente no contexto permitido. | Campos e unidade necessários; consulta não autoriza executar outra função. |
| Administrar operadores/permissões | Gerente/Administração conforme matriz existente. | Identidade validada, unidade, motivo e auditoria; não elevar privilégio por campo enviado pelo cliente. |

## 4. Sessão do cliente e dados privados

Proposta para manter o fechamento simples: reutilizar os dados informados sem exigir senha para montar/enviar um pedido. Para persistir e recuperar dados privados, estabelecer contexto próprio com identificador/credencial de sessão validado no servidor, vinculado ao rascunho e aos registros desse cliente.

Telefone e nome são dados de contato, não senha. Não oferecer consulta pública de endereços, pedidos ou histórico por telefone, ID do cliente ou número do pedido isolado. Reutilização de cadastro antigo, acesso em outro aparelho ou associação com outro vínculo exige método aprovado de identificação; não prometer esse recurso enquanto não existir.

O modelo precisa distinguir dados que o próprio contexto cadastrou de um cadastro preexistente encontrado internamente por Atendimento. Não vincular ou fundir registros públicos apenas por coincidência do telefone normalizado. Em outro aparelho sem contexto válido, o usuário pode iniciar outro rascunho sem receber os dados privados do cadastro anterior.

As respostas públicas trazem somente dados do próprio cliente e andamento necessário. Não retornar operadores, PIN/hash, auditoria interna, outros endereços/clientes ou toda a fila da unidade. Credenciais/tokens não entram em URL de compartilhamento, texto de WhatsApp, logs ou snapshots do pedido.

A opção exata de recuperação entre aparelhos, duração das sessões e regras de confirmação de identidade precisam ser fixadas antes de implementá-las; nenhum serviço de SMS/WhatsApp ou mensagem automática é contratado/ativado nessa etapa.

## 5. Sessão do colaborador e revogação

O código atual verifica ID/PIN no login e guarda dados de sessão no navegador. A evolução do fechamento deve conservar uma interação simples para o colaborador e acrescentar contexto autenticado de servidor: credencial de sessão vinculada ao operador legítimo, modo/unidade autorizados e validade/revogação. Não confiar em `operatorId`, `role` ou `units` escolhidos pelo cliente da API.

O backend revalida operador ativo, perfil, unidades e a autorização aplicável em cada ação. Logout, inativação ou perda de permissão devem impedir novas ações; trocar de modo/unidade exige validar a transição. O histórico mantém quem agiu quando tinha a autorização, sem reescrever eventos anteriores.

Não armazenar PIN/hash como substituto de sessão autenticada no navegador. Contas do provedor de autenticação e operadores precisam de vínculo explícito quando forem usadas juntas. Um token válido da aplicação não autoriza operar com o identificador arbitrário de outro colaborador.

A interface continua usando controles canônicos; o desenho de seleção/troca de modo e unidade será revisado no checkpoint correspondente. Não redesenhar login nem revogar sessões reais nessa tarefa documental. Duração e política de renovação das sessões precisam de decisão antes da implementação.

## 6. Política explícita do entregador

A restrição original da MOP admite política futura para recebimento pelo Delivery. O usuário solicitou expressamente que o entregador receba e assinale o pagamento, além de registrar problemas. A política proposta para o novo fechamento é:

1. Entregador ativo, autenticado, no modo Delivery e na unidade autorizada.
2. Acesso aos pedidos formalmente atribuídos a ele ou à transferência destinada a ele; não assumir entrega de outro colaborador por informar seu ID.
3. Registro independente de entrega e recebimento. Dois controles na interface não podem marcar automaticamente um fato que não ocorreu.
4. Forma e valor previstos vêm do pedido; registrar a forma/valor reais, transação quando disponível e troco efetivo. Alteração de preferência não dá permissão para alterar preço ou frete.
5. Informação de recebimento gera pendência para Caixa; cliente que já pagou não é cobrado novamente porque a prestação está pendente.
6. Problema de pagamento/entrega gera ocorrência destinada a Atendimento/Caixa/Gerente conforme contexto. Não cancelar, dar desconto, perdoar diferença ou emitir estorno pelo entregador.
7. Prestação de contas registra dinheiro e fundo de troco próprios; conferência permanece no Caixa. Transações de cartão/Pix são apresentadas para conferência, sem entrega fictícia de dinheiro físico.
8. Não permitir conferir o próprio acerto no mesmo contexto Delivery. Qualquer exceção de substituição/separação de responsáveis precisa de política específica aprovada e motivo.

O perfil Delivery existe na documentação, mas ainda não está na lista de perfis operacionais aceita pelo código. A implementação deverá tratar cadastro, autenticação, navegação e validação de servidor juntos, em escopo próprio; não basta acrescentar o nome ao menu.

## 7. Frete confirmado e competência gerencial

Regra confirmada pelo usuário: frete padrão de **R$ 3,00 (300 centavos)** para entrega, configurável por distância pelo gerente. Algumas entregas rurais podem ter valores maiores, chegando a **R$ 5,00**. Não aplicar R$ 5,00 a toda zona rural nem inventar faixa em quilômetros ou um teto global permanente.

O gerente terá competência para manter valor padrão, regras de distância/localidade aprovadas, vigência/ativação e motivo. Tipo de distância (trajeto/linha reta), ponto de origem, limites das faixas e método de obtenção ainda precisam ser definidos antes de qualquer cálculo automático. Não ativar serviço de mapas nem presumir geolocalização disponível.

Proposta de dados da configuração: unidade, valor padrão, critérios e valores das exceções, versão, validade, responsável e data da alteração. Cada orçamento/pedido guarda valor de frete e versão/regra aplicada. Alteração futura da configuração não muda o total de um pedido confirmado silenciosamente.

Retirada no balcão não tem cobrança de entrega. Para endereço fora de regra conhecida ou com exceção ainda não homologada, encaminhar conferência antes de confirmar um total definitivo; qualquer valor revisto precisa ser comunicado/reconfirmado. Atendimento/entregador não editam a configuração para contornar a regra.

Resposta confirmada na DEC-CATALOGO-228: **cobrar o frete do endereço em todos os pedidos de entrega**. Não aplicar gratuidade acima de R$ 60,00 nem combinar desconto de frete por inferência. A oferta foi desativada no cabeçalho e em Promoções do usuário, por seus controles de publicação existentes. Cálculo do frete e configuração gerencial ainda dependem da implementação das regras de distância/cobertura.

## 8. Auditoria e interfaces

Registrar ator real, perfil base, modo, unidade, ação, registro afetado, estado/versão anterior e novo, horário do servidor e motivo quando aplicável. Login/troca de contexto, permissões, frete, recebimento, ocorrência e conferência devem ser rastreáveis sem gravar credenciais.

Eventos públicos do cliente e eventos de integração futura não são atribuídos a operador fictício. A integração terá identidade/origem próprias e poderá confirmar somente fatos que o conector valide; não recebe permissão gerencial para alterar preço ou aceitar pedido fora da política aprovada.

Consulta, execução, autorização e administração são capacidades distintas. O servidor filtra campos/linhas antes de responder; a interface mostra ações efetivamente disponíveis, com confirmação somente depois de gravar. Um pedido encerrado continua no histórico autorizado e não expõe permanentemente dados de outros clientes ao entregador.

Não definir retenção, expiração ou acesso histórico amplo por inferência. O prazo e a finalidade de acesso ao histórico próprio serão homologados antes da disponibilidade real. Componentes, tipografia, seleções, divisórias e cores do catálogo permanecem a fonte visual.

## 9. Critérios de validação da implementação futura

| Cenário | Resultado necessário |
| --- | --- |
| Visitante informa telefone/ID de outro cliente. | Não recebe cadastro, endereços ou histórico privado. |
| Cliente com contexto próprio edita um endereço. | Edita seu cadastro; não muda destino de pedido enviado sem ação específica. |
| Atendente tenta conferir recebimento/fechar venda. | Execução recusada; informação assistida continua encaminhada ao Caixa. |
| Produção consulta contato/endereço ou tenta editar frete. | Campos/ação fora da finalidade não disponíveis. |
| Entregador tenta abrir pedido de outro entregador. | Acesso recusado sem transferência/atribuição legítima. |
| Entregador confirma recebimento e depois tenta aprovar o próprio acerto. | Recebimento registrado; aprovação em contexto Delivery recusada. |
| Caixa tenta aceitar pedido online como atendente. | Operação recusada sem modo/perfil autorizado; consulta operacional não amplia execução. |
| Gerente configura frete de outra unidade não autorizada. | Ação recusada, sem alterar configuração. |
| Frete muda após cliente confirmar pedido. | Pedido preserva a regra/valor combinados; eventual revisão exige fluxo próprio. |
| Navegador altera `role`, unidade, ID ou modo nos dados locais. | Backend não aceita a identidade/contexto falsificados. |
| Operador é inativado ou perde permissão durante a sessão. | Novas ações recusadas; histórico anterior preservado. |
| Conta administrativa usa ID de operador sem vínculo legítimo. | Operação da loja recusada; suporte não vira papel financeiro automaticamente. |
| Duas confirmações são reenviadas após falha de rede. | Mesmo resultado gravado, sem duplicar recebimento, venda ou conferência. |

Esses são critérios para os testes das etapas com código, não verificações já executadas no sistema em produção.

## 10. Checkpoint e sequência de construção

Preparado para revisão: matriz por perfil/ação/unidade, acesso privado do cliente, contexto de colaborador, política de recebimento do entregador, conferência do Caixa, competência gerencial do frete, auditoria e dependências de autenticação.

Pendente de implementação: sessões/contextos confiáveis, validações do servidor, cadastro/entrada do perfil Delivery, respostas com campos filtrados, componentes/telas e aplicação real do frete. Durações de sessão, recuperação entre aparelhos e políticas específicas de exceção não foram definidas por valores fictícios.

Próximo checkpoint: **etapa 4**, primeira tela de fechamento do cliente, conforme a sequência aprovada. A execução técnica das bases aprovadas nas etapas 2/3 precisa constar no contrato de implementação antes de conectar as telas aos dados privados. Layout/copy novos serão apresentados para revisão; persistência do pedido e liberação operacional permanecem nos checkpoints 5/6.

A elaboração da matriz na DEC-CATALOGO-227 não modifica schema, usuários, sessões reais, menus ou permissões em produção. O ajuste complementar da DEC-CATALOGO-228 retira somente a publicação da oferta de frete grátis no catálogo. Usar decisão/contrato próprios para implementar as permissões e demais funcionalidades e executar testes pertinentes, build e guards quando houver código.
