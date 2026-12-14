# DEC-CATALOGO-357 — Entrega, pagamento e exclusao no resumo

Status: approved_later. Fonte: pedido explicito do usuario e screenshot C:/Users/aiste/AppData/Local/Temp/codex-clipboard-b223f67f-a758-4b1b-8e95-80d961b31e56.jpg.

O usuario pediu que o local de pagamento acompanhe a modalidade de entrega, que somente os valores sejam divididos, que a entrega tenha chevron para alterar e que a lixeira apareca nos itens autorizados. Confirmou: “Até antes de sair para entrega; depois, somente com autorização do gerente”. A divisao entre formas (20 Pix e 33 Credito, DEC356) continua; local de cobranca e unico e derivado da modalidade.

Evidencias locais: OrderPaymentPreference passava fulfillment=pickup fixo; CatalogItems usava OperationalItemCard sem actions. Reusar ChangedItems (permissao no servidor), CheckoutPaymentStep, InlineOrderSection, changes.preview/save/decide, taxas urbanas/rurais de catalogDeliverySettings e endereco cadastrado. Nao conceder permissao a contas reais. Sem alterar dados originais de submissao/recebimentos; entrega vigente em snapshot opcional, historico de autor/antes/depois e recalculo de taxa/total. Depois da saida (ou atendimento concluido) mudanca fica no protocolo gerencial existente. Reconciliar fundos/recebimentos pelas regras existentes; preservar pendencias/estornos de DEC354 e autorizacoes posteriores. Mesa/comanda e atendimento fisico concluido nao sao convertidos silenciosamente; manter fatos, nao apagar entrega/servico efetivo.

Scope: acessos comerciais existentes de Delivery/presencial/Caixa Matriz; correcao de local no componente compartilhado tambem cobre Filial. Producao/conferencia continuam sem editar; cardapio/rotas/pagamento/historico/impressoes leem modalidade atual. Confirmacoes e campos canonicos, dia/noite. Nenhuma mudanca de autenticacao, PIN, chat, API WhatsApp, HTTPS, commit ou push.

Validacao: regressao das duas falhas, troca antes/depois da saida com servidor/roles, endereco/taxa/saldo, concorrencia/retry, snapshots originais e autorizacoes anteriores; tipos app/backend, lint, formato, build, guard:all, auditoria de baseline. Ativacao local apos backup completo antes/depois (autorizacao persistente qa334).

Complemento da mesma correcao DEC356/357: TablesPanel possui apresentacao comercial propria das linhas em ConsumptionItemCard. Reusar a acao canonica de exclusao no campo actions, conservando todas as receitas/rodadas/notas, leitura e permissoes. Incluir somente TablesPanel.tsx no contrato antes da edicao; snapshot anterior salvo e entradas originais da baseline mantidas.
