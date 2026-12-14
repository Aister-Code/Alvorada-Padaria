# DEC-CATALOGO-353 — Validacao

## Implementado

Janela de cancelamento mostra Valor do pedido a partir de current.totalCents autorizado, antes de Total previsto. Inclui frete/descontos e alteracoes aprovadas anteriores; nao calcula pelo preco atual do catalogo. Vale para solicitacao a outra pessoa ou confirmacao propria e quando todas quantidades sao zeradas. Mantida revisao obrigatoria por fingerprint em mudanca concorrente. Reusa tipografia/formatador existentes, controles X e responsabilidade das DEC351/352. Contextos consumidores verificados: caixa/page, presencial/TablesPanel/page, DispatchPanel, FinanceQueue e OrderActionsMenu que abrem o MESMO editor operacional; inclui Delivery/balcao/mesas/caixa autorizados em Matriz. Sem alteracao em apresentacao de edicao nao cancelante.

## Financeiro existente auditado

Ja existe devolucao pendente no saldo e PaymentControl/Conferencia. Testes isolados de cancelamento TOTAL pago com dinheiro/credito/debito/Pix mostram:

1. Pedido solicitado permanece com valor/recebimento original, sem refund antes de autorizacao; recusa preserva registro financeiro integral.
2. Aprovacao altera o total para zero e calcula balance negativo no valor efetivamente recebido, mantendo receipt e saleId.
3. Conferencia prematura e bloqueada; confirmacao da devolucao guarda valor/metodo/referencia/ator do caixa.
4. Repeticao com mesmo nonce retorna mesmo resultado e nao duplica devolucao.
5. Ainda exige conferencia depois do refund; check cria um ajuste contabil negativo de todo valor e mantem a venda original unica.

Isso registra a devolucao feita fora do ERP; nenhum retorno real de cartao/Pix/dinheiro foi executado em QA. Codigo financeiro de producao permaneceu protegido e sem alteracao.

## Proposta pendente de comunicacao especifica

O aviso proprio ao caixa ainda nao existe; fluxo proposto consta em DEC-CATALOGO-353-fonte.md, seis pontos: pendencia somente apos autorizacao com saldo devido; mesma fonte financeira; aviso persistente aos autorizados; atalho Devolucoes para pedido exato; execucao/conferencia/registro da devolucao; retorno ao solicitante. Somente aprovacao anterior do Valor do pedido foi implementada nesta rodada, sem criar tarefa/alerta financeiro paralelo ou apagar aviso gerencial.

## Validacoes

- 131 testes aprovados: OrderChanges, CancellationSettings, changes backend e finance backend. Inclui sete novos casos (dois UI/temas/concorrencia e cinco financeiros) e regressao de valores/controle X/rascunhos/permissoes/idempotencia/contabilidade existentes.
- Tipos app e backend, build, ESLint e Prettier aprovados; exit codes em qa353/run-status.json.
- Baseline e fontes anteriores salvas antes de alteracoes. Auditoria de deltas/arquivos protegidos/staging/copies em qa353/audit.json; npm run guard:all registrado em qa353/guard.log e run-status.json no fechamento.
- Validacao automatizada; sem inspecao visual em celular fisico ou IAB, mantendo bloqueio de URL anterior sem contorno.

Somente apresentacao frontend e testes locais. Nenhuma consulta/mutacao de pedido real, alteracao de regras/permissoes/backend/usuarios/PINs, deploy/cloud/HTTPS, staging/commit/push. Evidencias: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa353. Decisoes usadas: DEC-CATALOGO-353 e autorizacoes anteriores preservadas, em especial DEC351/352.
