# DEC-CATALOGO-354 — Devolucoes e comunicacao ao Caixa

Status: approved_later. Usuario em 14/10/2026: "aprovado, implemente" em resposta aos seis pontos da mensagem anterior.

## Proposta aprovada

1. Gerar pendencia apos aprovacao, pelo valor efetivamente devido.
2. Manter alerta para caixa, gerente e proprietarios autorizados ate resolver.
3. Disponibilizar Caixa / Devolucoes com contador, pedido, cliente, valor e forma de pagamento.
4. Reutilizar Registrar devolucao com referencia, responsavel e horario. Cartao/Pix efetivados na operadora/banco e registrados no ERP.
5. Encerrar apos devolucao e conferencia financeira.
6. Registrar tudo no historico e avisar solicitante da conclusao.

Preservar aprovacao gerencial, responsavel da DEC351, valor/X das DEC353/352, papeis/funcões/unidades, alteracoes posteriores autorizadas, regras do dinheiro/cartao/Pix, fingerprints/nonce/versao e snapshot do recebimento/venda original. Sem reembolso bancario automatico ou recibo inventado. Aplicar contextos ja cancelaveis Delivery/balcao/mesas/caixa de Matriz em dia/noite e escalas existentes; APIs privadas respeitam unidade e papeis existentes, incluindo colaborador com funcao Caixa autorizada.

## Arquitetura verificavel

- Finance.balanceCents ja usa source.totalCents-netReceived(receipt+suplementos-refunds); changes.apply ja reabre pending apos reducao autorizada. Fonte unica para fila/contador/aviso; etapa devolver quando saldo negativo, conferir quando devolucao feita e conferencia ainda pendente. Solicitacao recusada/pendente e pedido nao pago nao viram estorno.
- Metadados opcionais MINIMOS em registros existentes: financeFields.refundNotice com IDs de alteracoes causadoras e indice inicial de refunds do ciclo; changeFields.refundCompletion com ponteiro ao evento check factual. Nao criar segunda tabela/tarefa/saldo/ciclo financeiro. Dois indices aditivos de autor da decisao e responsavel para localizar resultados privados, junto ao by_requester existente. Apontar conclusao na MESMA transacao do check ja autorizado, sem incrementar versao comercial imutavel nem duplicar evento. Isso conserva respostas ate leitura mesmo quando outra alteracao posterior abrir um novo ciclo; multiplas reducoes na mesma conferencia conservam destinatarios. Legados ativos derivam causa somente de snapshots/versoes/eventos verificaveis.
- refundModel/refunds novos projetam leitura/fila/resultados e recibo de leitura de notificacao. Autorizacao Caixa/gerencial para pendentes; resultado privado para solicitante/decisor/responsavel reais, unidade validada. Ler usa administrativeReceipts existente e nunca quita pendencia de negocio. Documentos/eventos originais continuam fatos.
- FinanceQueue e PaymentControl canonicos: filtro refundsOnly em view check, permitido exclusivamente modo Caixa; fila unica paginada, nome/celular/pedido e dados do pagamento factual. Direct-open por ID autenticado usa mesmos componentes. Proteger mudanca/navegacao durante acao e rascunho na falha, sem nova UI financeira local. Progresso/contato/chat/impressoes existentes preservados.
- OrderCancellationNotice / OperationalPersistentNotice: compor devolucoes e resultados no MESMO publisher/slot, reader unico por fonte e sessao; nada de outra faixa consultando em cada modal. Pendentes conhecidos permanecem durante loading/falha com retry canonico; nenhuma dispensa/Ciente fecha devolucao. Excluir login/publico e unidades/papeis indevidos. Alertas ERP aberto; push fica para HTTPS conforme autorizacao anterior.
- Central e principal: categoria/atalho Devolucoes por mesma fonte, regras de pendencia nao resolvidas por assumed/ack/archive; resultados privados reconhecidos por recibo de leitura. Abrir pedido/resultados exatos sem perder contexto; nav/panel busy/foco existentes. Generic arrival nao duplica publisher.
- Historico financeiro ja guarda refund e check com valor/metodo/referencia/ator/hora. Historico do pedido enriquece alteracao com a conclusao do mesmo evento e controle expansivel canonico. Aviso de conclusao ao solicitante e responsavel factual persiste ate abrir/ler, sem mensagem externa ou novo poder de aprovar.

## Validacao / ativacao

Banco ficticio e testes DOM: pago/não pago, aprovado/pendente/recusado, quatro metodos, reducao parcial/total, suplementos/repeticoes/concorrencia, conferencia antes da devolucao bloqueada, varios casos/ciclos, privada/unidade/papel/funcoes, leitura sem quitar, legado, historico/retorno e tema/escala/modal/loading/falha/retry/paginacao/acesso direto. Tipos app/backend, build/lint/format/guard:all e auditoria de baseline/protegidos/staging.

Ativacao exclusivamente no backend local 127.0.0.1:3210, apos copia completa antes/depois na qa334 ja explicitamente autorizada, dry-run sem remocao de indices; config lida internamente e credenciais nunca impressas. Prova de endpoints com credencial ficticia e preservacao de dados reais. Sem mutacao de pedidos reais em QA, migração de historico inventado, cloud/HTTPS, alteracao de arquivos gerados/auth, staging/commit/push.
