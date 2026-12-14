# Fechamento — etapa 2: contratos, estados e vínculos

Autorização documental: `DEC-CATALOGO-226`. Base confirmada: `DEC-CATALOGO-225`. A estrutura apresentada foi aprovada pelo usuário na `DEC-CATALOGO-227`, que também confirmou o frete padrão. O documento não significa implementação de tabelas, endpoints ou interface; detalhes que exigiam política específica continuam sujeitos à decisão correspondente.

## 1. Contexto de unidade

O usuário confirmou unidade 1 = Matriz e unidade 2 = Filial. O catálogo online inicial atende somente a Matriz; os demais dados/operações da Filial permanecem acompanhados normalmente.

O contexto de unidade acompanha solicitação, pedido, itens, endereço selecionado, recebimento, conferência, ocorrência, venda e evento. Vínculos entre registros de unidades diferentes devem ser recusados. Escolher apenas a primeira unidade do operador não define automaticamente a unidade de um pedido.

As chaves `matriz`/`filial-1` aparecem na configuração local inicial. Há também fallback `alvorada-01` em módulos operacionais. A proposta é resolver explicitamente o contexto da Matriz na configuração do catálogo, sem usar um fallback solto nem renomear registros antigos. A chave real e qualquer equivalência legada precisam ser verificadas antes de gravar os novos pedidos. A confirmação do nome operacional não comprova o conteúdo atual do banco.

## 2. Registros separados ligados ao mesmo pedido

Os nomes abaixo descrevem responsabilidades lógicas, não novas tabelas já criadas. A implementação futura deve aproveitar as estruturas existentes quando compatíveis, evitando dois cadastros para o mesmo conceito.

| Registro lógico | Dados mínimos da proposta | Responsabilidade |
| --- | --- | --- |
| Cliente e endereços | Vínculo seguro com cliente, nome/telefone, unidade e vários endereços com identificação estável. | Cadastro reutilizável; não modifica o destino de pedidos antigos. |
| Rascunho e solicitação | Sessão, revisão, contato, modalidade, endereço escolhido, sacola completa, preços, preferência de pagamento, troco solicitado, unidade e chave da operação. | Preserva escolhas e registra o envio à conferência do atendente. |
| Pedido operacional e itens | Solicitação de origem, número operacional, unidade, modalidade, contato/endereço copiados, itens personalizados, totais, versão aceita e responsáveis. | Surge após conferência/aceite; orienta preparo, separação e conclusão. |
| Entrega ou retirada | Pedido, modalidade, responsável, destino copiado, saída, entrega/retirada e ocorrências vinculadas. | Registra o que aconteceu fisicamente, independentemente do pagamento. |
| Preferência e recebimento | Forma escolhida, forma efetivamente usada, valor aplicado ao pedido, dinheiro entregue/troco quando houver, responsável, horário, origem manual/integrada e referência da transação quando disponível. | Distingue intenção de pagar e recebimento informado pelo colaborador. |
| Conferência e prestação de contas | Recebimentos conferidos, responsável do Caixa, dinheiro esperado/entregue, saldo de troco, diferença, motivo e situação. | Confere valores sem cobrar novamente um cliente que já pagou. |
| Evento e ocorrência | Unidade, registro de origem, ação, estado anterior/novo, ator, data do servidor, versão, motivo, destino e vínculo com correção. | Mantém histórico e encaminha exceções ao responsável. |

Não criar um registro de venda no momento de escolher a forma de pagamento, iniciar o fechamento, sair para entrega ou informar recebimento. A venda permanece sob responsabilidade do Caixa e deve existir uma única vez por pedido, de acordo com a regra de fechamento aprovada.

## 3. Cliente e endereços

1. Reutilizar contato já informado, com possibilidade de editar. Nome e telefone do navegador não comprovam identidade nem autorizam consulta pública a endereços no banco.
2. Associar vários endereços ao cliente em contexto autorizado. A escolha do pedido aponta para um endereço, mas guarda também uma cópia integral do destino confirmado.
3. Endereços precisam de identificação estável para não depender da posição no array. Apelido, endereço padrão, limite de quantidade e autopreenchimento continuam detalhes a aprovar.
4. Editar/remover endereço do cadastro não muda automaticamente um pedido já enviado. Alteração do destino de um pedido é outra ação: requer responsável, motivo, nova versão e comunicação quando afetar a execução.
5. Retirada no balcão não exige endereço de entrega e não apaga os endereços cadastrados do cliente.
6. Acesso em outro aparelho, associação com cadastro existente e verificação de identidade serão resolvidos na etapa 3. Não fundir cadastros, alterar a unidade de um cliente nem expor um cadastro apenas porque o telefone coincide.

## 4. Sacola, preços e versões

O rascunho é editável; o envio guarda uma versão confirmada. O aceite do atendente deve referenciar a mesma versão vista e confirmada pelo cliente. Uma alteração posterior produz nova revisão/evento; não modifica silenciosamente o conteúdo enviado.

Preservar produto, quantidade, categoria, setor/origem, variante, sabores, tamanho, borda, retiradas e adicionais por metade, observação e componentes de preço. Os contratos atuais do carrinho/conversão são a base de reaproveitamento, mas o modelo visual contém retiradas por metade que não aparecem explicitamente no objeto atual de configuração da pizza. O mapeamento precisa cobrir essas escolhas antes de persistir o fechamento.

O servidor valida disponibilidade e preços na unidade correta. Diferença em relação à versão confirmada exige revisão do cliente, sem alterar automaticamente o valor combinado. Não alterar regras já aprovadas de precificação de pizzas, arredondamento, adicionais ou opções.

Valores monetários do novo contrato devem usar centavos inteiros na fronteira interna, com conversão explícita do formato atual. Regras de preço e arredondamento aprovadas continuam intactas. Não migrar valores históricos nem aplicar arredondamento genérico sobre preços já calculados.

Total final proposto = soma dos totais dos itens + frete aprovado − descontos autorizados. Cada total de item já inclui suas opções/adicionais conforme a regra aprovada; não somá-los novamente. Frete, área e descontos ainda dependem de regras homologadas. Nenhum valor de frete ou prazo é inventado nesta etapa.

Complemento confirmado na DEC-CATALOGO-227: frete padrão de R$ 3,00 (300 centavos), com regras de distância configuradas pelo gerente; algumas entregas rurais podem chegar a R$ 5,00. Na DEC-CATALOGO-228 o usuário confirmou cobrança do frete do endereço em todos os pedidos de entrega, sem gratuidade acima de R$ 60,00; retirada no balcão não cobra entrega. Faixas, método de distância e cobertura ainda precisam ser definidos antes do cálculo efetivo. Este registro não ativa frete nem altera total histórico; a oferta de gratuidade foi desativada no catálogo em ajuste próprio da DEC-CATALOGO-228.

## 5. Estados propostos e independentes

Os códigos abaixo são uma proposta interna para revisão, não copy aprovada nem substituição do vocabulário existente. Sessões e snapshots já têm enums próprios, que não serão reutilizados com outro significado nem alterados nesta tarefa.

| Eixo | Vocabulário proposto | Significado e limite |
| --- | --- | --- |
| Solicitação | `rascunho`, `aguardando_atendente`, `aceita`, `recusada`, `cancelada` | Envio não libera preparo; aceite gera/vincula o pedido operacional uma única vez. |
| Pedido operacional | `aceito`, `em_preparo`, `pronto`, `concluido`, `cancelado` | Coordena preparo/separação e conclusão física; não representa dinheiro recebido. |
| Entrega/retirada | `pendente`, `em_rota`, `entregue`, `retirado`, `nao_realizado` | Retirada não passa por em rota; falha de entrega preserva histórico e ocorrência. |
| Pagamento do cliente | `a_receber`, `recebido`, `em_apuracao`, `sem_cobranca` | Recebido significa informação válida de recebimento pelo colaborador. Conferência do Caixa pode continuar pendente. Sem cobrança depende de cancelamento/regra autorizada sem recebimento existente. |
| Conferência do recebimento | `pendente`, `conferido`, `divergencia` | Conferência pelo Caixa, sem afirmar liquidação bancária automática. |
| Prestação de contas em dinheiro | `nao_aplicavel`, `pendente`, `conferida`, `divergencia` | A transferência física do dinheiro ao Caixa é independente do pagamento do cliente. |
| Ocorrência | `aberta`, `em_tratamento`, `resolvida` | Motivo, responsável e solução preservados; resolver ocorrência não inventa entrega ou recebimento. |

Pagamento parcial, múltiplas formas no mesmo pedido, reembolso, reentrega e desconto de exceção não ganham regras automáticas por esta proposta. Devem ter política aprovada no checkpoint correspondente. O modelo admite vínculos com registros de ajuste futuros, sem apagar um recebimento anterior.

## 6. Ações, efeitos e invariantes

| Ação | Pré-condição da proposta | Efeito permitido | Efeito que não ocorre automaticamente |
| --- | --- | --- | --- |
| Abrir/editar fechamento | Sacola e contexto válidos. | Atualiza rascunho; preserva sacola e escolhas. | Criar venda ou liberar preparo. |
| Enviar solicitação | Contato, modalidade, endereço se entrega e total confirmados. | Grava versão enviada, protocolo e evento para Atendimento. | Marcar pago ou aceitar em nome do atendente. |
| Aceitar solicitação | Atendente autorizado confere disponibilidade, versão e valores. | Vincula pedido/itens uma única vez; encaminha itens aos setores. | Exigir pagamento antecipado nessa operação presencial. |
| Recusar/cancelar | Permissão e regra aplicáveis, motivo registrado. | Preserva solicitação/pedido e comunica o cliente. | Apagar eventos ou recebimentos; emitir estorno inexistente. |
| Registrar saída | Pedido pronto, responsável vinculado e modalidade entrega. | Registra em rota, endereço e instruções confirmadas. | Marcar entregue ou recebido. |
| Confirmar entrega/retirada | Colaborador autorizado informa o ocorrido. | Atualiza somente conclusão física e gera evento. | Marcar pagamento sem informação de recebimento. |
| Informar recebimento | Pedido válido, colaborador autorizado e valor/forma efetiva informados. | Registra recebimento assistido e pendência de conferência do Caixa. | Encerrar prestação de contas ou declarar crédito bancário. |
| Registrar problema | Pedido/solicitação vinculados e motivo. | Abre ocorrência e encaminha contexto ao responsável. | Dar desconto, cancelar, estornar ou marcar entregue/pago. |
| Conferir no Caixa | Recebimento e contexto válidos, operador autorizado. | Registra conferido ou divergência. | Cobrar de novo só por haver prestação de contas pendente. |
| Prestar contas | Dinheiro e troco sob responsabilidade do entregador. | Registra dinheiro entregue e diferença; vincula conferência. | Transformar cartões/Pix em dinheiro físico entregue. |
| Fechar venda | Conferência financeira e entrega/retirada confirmadas, conforme regra a homologar. | Cria/vincula uma única venda e eventos de encerramento. | Trocar o andamento físico por um status financeiro nem gerar venda duplicada. |

Entrega e recebimento podem ser informados juntos pela interface, mas cada ação tem validação e efeito próprios. Se o operador informar uma entrega sem pagamento, a situação permanece entregue e a receber, acompanhada de ocorrência quando exigida pela política. Não esconder inadimplência nem falsificar recebimento para permitir concluir a entrega.

Um erro/reenvio de confirmação deve retornar o resultado já gravado quando for a mesma operação. Se nada foi gravado, manter a ação pendente. Não mostrar sucesso antes da resposta do servidor. Não prometer funcionamento offline nesta etapa; política de fila/reenvio deve ser especificada antes de implementá-la.

## 7. Preferência, recebimento e conferência

A forma escolhida pelo cliente é instrução para o colaborador. Guardar separadamente a forma efetiva, permitindo registrar uma mudança no momento do recebimento com histórico. A troca não muda o preço sem regra específica aprovada.

Crédito, débito e Pix são confirmados presencialmente no equipamento/conta da empresa; o colaborador registra o resultado no ERP. Preferência, tentativa recusada ou comprovante enviado pelo cliente não são confirmação automática do banco. Registrar Sipag/Cielo e referência da transação quando disponível, sem coletar número completo do cartão, PIN, senha bancária ou credencial em campos do pedido.

O recebimento informado pelo entregador deve aparecer como tal ao Atendimento e Caixa. Se ele informou que recebeu integralmente, o saldo do cliente não volta a pendente porque ainda falta conferir o dinheiro. Uma divergência abre apuração; não estabelece automaticamente uma nova cobrança ao cliente.

Valor incompleto ou diferente do combinado não pode ser marcado como integralmente recebido. Registrar o valor real e abrir a exceção para resolver conforme política aprovada. Não ativar pagamentos mistos/parciais, desconto ou perdão de diferença sem aprovação de regra específica.

No balcão, o operador registra recebimento e retirada de forma igualmente rastreável. Se recebeu antes de entregar os itens, manter esse recebimento vinculado sem concluir automaticamente a retirada.

## 8. Dinheiro e troco sem duplicar receita

Guardar separadamente total devido, troco solicitado, cédulas/valor entregues pelo cliente, troco efetivamente devolvido e valor aplicado ao pedido. Troco para um valor declarado no checkout é previsão; pode diferir do valor entregue na prática.

Exemplo ilustrativo, sem configurar um preço real: pedido de R$ 60,00; cliente entrega R$ 100,00; colaborador devolve R$ 40,00. O recebimento aplicado ao pedido é R$ 60,00. Os R$ 100,00 não são uma venda de R$ 100,00.

Se o Caixa forneceu R$ 50,00 de troco ao entregador, o dinheiro esperado no retorno desse exemplo é R$ 110,00: R$ 50,00 iniciais + R$ 100,00 recebidos − R$ 40,00 devolvidos. O registro precisa distinguir os R$ 60,00 da venda e os R$ 50,00 do fundo de troco. Sem fundo inicial, o exemplo só é operacionalmente possível se o entregador tiver origem autorizada para o troco; não presumir dinheiro próprio.

A prestação vincula os recebimentos em dinheiro e o fundo de troco efetivamente entregue. Diferença entre esperado e entregue exige motivo e conferência. Despesas, adiantamentos, remuneração e descontos do entregador dependem de política própria; não deduzi-los automaticamente do acerto.

Cartão e Pix entram na conferência das transações. A liberação do cartão no equipamento e o posterior crédito líquido na conta são fatos distintos. Conciliação de taxas/prazos/bancos pertence à etapa 11 e à futura integração.

## 9. Auditoria, edição e duplicidade

- Todas as mudanças registram unidade, ação, horário do servidor, origem, ator, versão e resultado. Edição/cancelamento/correção inclui motivo e referência ao registro anterior.
- Ator pode ser cliente em contexto público seguro, colaborador autenticado ou sistema integrado futuro. Não atribuir envio público a um operador fictício para satisfazer o schema atual de eventos.
- Eventos anteriores não são reescritos. Correções financeiras produzem registros vinculados; não apagam recebimentos, ocorrências ou conferências.
- A chave de uma operação identifica unidade, contexto e pedido/solicitação. Mesmo envio com mesma chave e conteúdo retorna o resultado existente; mesma chave com conteúdo diferente é conflito que exige nova revisão.
- Aceite, itens, vínculos e eventos devem ser gravados atomicamente. Duas confirmações do atendente não podem gerar dois pedidos; duas confirmações de recebimento não podem somar o dinheiro duas vezes.
- A versão esperada impede um colaborador de confirmar dados antigos após alteração feita por outro. Em conflito, mostrar o estado atual e permitir nova conferência.
- Identificadores/referências externas ficam isolados por provedor e conta quando a integração existir. Notificações repetidas não podem duplicar recebimento ou venda.
- Datas são guardadas com referência inequívoca do servidor. Relatórios precisam respeitar o fuso e o período operacional da unidade, a definir; não usar corte UTC de forma implícita.

## 10. Informação para cliente e colaborador

O cliente acompanha estados simples de pedido e pagamento. Não recebe detalhes internos de setores, prestação do entregador, chaves técnicas ou conferência bancária. Antes do aceite, deve ficar claro que o pedido foi recebido e aguarda confirmação do atendente.

O colaborador vê somente dados e ações necessários à sua função, com pendências explícitas. A proposta funcional de duas marcações independentes (entrega e recebimento) será desenhada na etapa 8, reutilizando os componentes canônicos. Este documento não aprova novos botões, cores, dimensões ou posicionamentos.

Ocorrências de entrega, pagamento e conferência levam contexto para Atendimento, Caixa ou Gerente conforme a matriz da etapa 3. Registrar ocorrência não equivale a implementar notificação automática por WhatsApp; o canal atual de Ajuda permanece preservado.

## 11. Compatibilidade e integração futura

O código atual usa `pedido.status` também para pago; essa informação não deve ser reinterpretada ou substituída sem mapear os leitores, filas e relatórios. A evolução proposta é versionada e explícita, com novos registros/eixos de fechamento e um adaptador de leitura para legados quando necessário. Mapeamento não significa migração autorizada.

Os enums de sessão e conversão, a regra de preço da pizza, a montagem, a sacola, as imagens, a configuração de Destaques e as operações da Filial permanecem intactos nesta tarefa. Relatórios/Destaques devem consumir a venda uma única vez na unidade e período corretos quando os novos fluxos forem conectados.

Proposta de responsabilidades de código para futura implementação: contratos/validações compartilhados; regras de domínio sem markup; gravação transacional no backend; apresentação com componentes canônicos; conectores de pagamento separados. Evitar regras financeiras duplicadas em páginas e novos blocos extensos no arquivo principal do catálogo.

A origem manual é utilizada inicialmente. Origem integrada, provedor, referência externa, eventos de confirmação e registros de ajuste devem poder ser adicionados sem substituir histórico do pedido. Integração real ainda precisa de solução/modelo/contrato, habilitação, credenciais protegidas no servidor, conector e testes. Preparar os vínculos não deixa uma API pronta para ativar por um botão.

## 12. Cenários para homologação futura

| Cenário | Resultado obrigatório da proposta |
| --- | --- |
| Cliente com dois endereços escolhe o segundo. | Pedido guarda o segundo destino e não depende da ordem posterior do cadastro. |
| Cliente edita endereço depois do envio. | Destino do pedido enviado permanece; mudança exige ação e evento próprios. |
| Pizza com duas metades e retiradas diferentes. | Cada metade preserva sabor, retiradas e adicionais, sem juntar tudo nem duplicar preço. |
| Cliente envia duas vezes por conexão lenta. | Uma solicitação/protocolo; nenhum preparo automático. |
| Dois atendentes tentam aceitar. | Um pedido operacional, uma versão aceita, itens e eventos coerentes. |
| Entregador confirma entrega, mas cartão foi recusado. | Entregue, pagamento a receber e ocorrência; sem recebimento fictício. |
| Entregador recebeu dinheiro; ainda não voltou. | Cliente consta como recebido; prestação de contas pendente. |
| Forma escolhida foi dinheiro, mas cliente usa débito. | Preferência preservada, forma efetiva débito e transação conferível. |
| Caixa encontra diferença no dinheiro do entregador. | Divergência em apuração com motivo; sem cobrar novamente automaticamente o cliente. |
| Cliente retira e paga no balcão. | Recebimento e retirada vinculados, conferência e uma única venda. |
| Falha após servidor salvar confirmação. | Reenvio recupera resultado existente, sem duplicar valores/eventos. |
| Cancelamento após recebimento informado. | Registro anterior permanece e gera tratamento financeiro; sem estorno automático inexistente. |
| Acesso por outro telefone/aparelho ou unidade. | Dados privados não são expostos sem contexto autorizado. |
| Callback futuro do provedor é repetido. | Um efeito financeiro, sem venda/recebimento duplicados. |

Esses são critérios de validação para as etapas com implementação, não testes já executados nem indicação de que os fluxos estão disponíveis.

## 13. Checkpoint desta entrega

Preparado: separação de registros, endereços do cliente/pedido, composição versionada, estados propostos, ações e efeitos, recebimento assistido, dinheiro/troco, conferência, auditoria, contexto Matriz/Filial e compatibilidade.

Ainda requer homologação antes de entrar no código: vocabulário e transições propostos; chave real de unidade/contexto seguro; regras de identidade/endereço; frete/área/prazo; políticas de ajustes, cancelamento, reentrega, pagamento incompleto e conferência; fuso operacional; classificação financeira e conectores futuros. Cada detalhe será levado ao checkpoint pertinente, sem bloquear a elaboração independente dos demais contratos.

Após aprovação da estrutura da etapa 2, a matriz de acessos/contexto seguro foi preparada no documento `Fechamento-Etapa-3-Acessos-e-Permissoes.md`, sob DEC-CATALOGO-227. A implementação do fechamento do cliente permanece na etapa 4 e as gravações operacionais na etapa 5, com contratos e decisões próprios.
