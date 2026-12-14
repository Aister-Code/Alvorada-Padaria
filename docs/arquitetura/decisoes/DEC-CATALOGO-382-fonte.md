# DEC-CATALOGO-382 — Periodos e conferencia do entregador

Status: aprovado.

## Fontes humanas verificaveis

Pedido: “ficou muito confuso esse recebimento para entrega, teria q ser algo simples, como conferido e recebido, no botao, assim evita ficar manipulando muitas telas, qnto menos telas os colaboradores trocarem, melhor. implemente o restante, lembrando que o gerente pode colocar o entregador em quantos periodos forem necessarios. obs.: na conferencia do pedido, que aparece na tela de entrega, basta o nome de quem conferiu, data e hora, pois os itens estarao exatamente como o entregador receber, se houver divergencia o entregador ajusta o pedido e o sistema gera um comunicado para quem conferiu dar um ciente que estava diferente do que ele havia conferido - crie uma solucao bem clean e pratica com mensagem objetiva mostrando o que foi ajustado.”

Regra confirmada em resposta ao esclarecimento: “Entregador confirma; embalador dá Ciente (recomendado)”. A pergunta explicava que a alteracao deve estar aprovada pelas regras atuais antes da confirmacao dos itens atualizados.

## Decisao aprovada

1. Conferido e recebido no proprio card; depois Sair para entrega. Sem tela extra de recebimento.
2. Gerente/proprietarios cadastram quantos periodos forem necessarios por entregador, com inicio e fim; podem atravessar datas. Sobreposicoes do mesmo colaborador nao multiplicam candidatos.
3. Um unico entregador autorizado no periodo recebe os novos encaminhamentos automaticamente. Varios exigem escolha por nome no mesmo seletor do resumo e expandido. Alteracao da escala nao reatribui pedidos em andamento nem revoga acesso para concluir uma entrega atribuida. Antes do primeiro cadastro de periodos, a designacao manual existente permanece disponivel para compatibilidade; nao ocorre designacao automatica sem configuracao gerencial.
4. Conferencia na entrega mostra somente quem conferiu, data e hora; itens atuais continuam na secao Pedido.
5. Ajuste originado pelo entregador e efetivamente autorizado/aplicado apos conferencia gera comunicado objetivo com antes/depois ao conferidor. Ciencia usa Central/Pendencias existente e permanece auditavel. Solicitacao recusada ou ainda pendente nao cria falso aviso de ajuste realizado.
6. Sem exigir reconferencia do embalador para divergencia autorizada; o entregador confirma os itens atualizados. Preparo adicional e autorizado, pagamento, estornos e permissoes existentes continuam obrigatorios.
7. Grade/Lista e dia/noite usam componentes canonicos. Sem alterar cadastros de usuarios ou permissoes reais, sem operar pedidos reais na validacao, sem staging, commit, push ou publicacao externa.

## Evidencias locais

- convex/operations/dispatch.ts: confirmReceipt, designacao e versao/fingerprint do pedido.
- convex/operations/fulfillment.ts: conferencia, liberacao e fonte atual de itens.
- convex/operations/changes.ts: autorizacao e aplicacao efetiva do ajuste.
- convex/administration/central.ts e schema.ts: comunicados individuais, ciencia e historico existentes.
- src/pages/operations/ConferenceResponsibility.tsx: controles canonicos de responsabilidade com edicao interna.
- DEC-CATALOGO-381 e DEC-CATALOGO-371: fluxo de entrega vigente e operacao sem cestinhas.
