# Validação DEC-CATALOGO-545

Decisão: DEC-CATALOGO-545, fonte e proposta aprovadas preservadas no contrato.

## Entrega

Caixa > Contas dos clientes abre a lista geral por período, agrupada por ID real do cliente. Os acessos existentes Cliente > Contas do cliente abrem a consulta compartilhada. Detalhe mostra itens da venda completa e vendedor factual; recebimentos identificam seu próprio recebedor. Pedido original é somente consulta, sem mover etapa. Parcelas usam valor e abatimento próprios; nunca somam o total inteiro da venda por parcela. Datas ausentes não são inferidas nem classificadas como atraso.

Extratos resumido/detalhado usam o mesmo layout JavaScript da estação física, com seleção de contas, datas, parcial, saldo, vendedor no detalhado e espaço para assinatura. São documentos de conferência, separados de recibos. Preview não cria impressão. Envio explícito, autorizado, idempotente, imutável e protegido contra alterações de saldo entre preview e fila. Sem estação, o trabalho aguarda na fila.

## Verificações

- 59 testes passaram na rodada ampla; 7 falhas antigas do Caixa foram reproduzidas com as cópias imutáveis anteriores à DEC545, com os mesmos nomes e sem modificar suas asserções.
- Novo acesso do Caixa: 1/1 passou. Soma com a rodada ampla: 60 testes distintos aprovados.
- Última rodada de consulta/recebimento após os ajustes de atualização concorrente: 22/22 passaram (repetição de casos já contados).
- Impressão e agente com driver simulado: 29/29 passaram. Total distinto aprovado: 89.
- Lint dos arquivos alterados sem erros; TypeScript de 12 arquivos de runtime com zero diagnósticos.
- Preview nativo em 320px/noite/leitura ampliada, 360px/dia e desktop/dia. Campos de data completos, botões de mesma altura, consulta, itens/vendedor, pagamentos e extrato com assinatura conferidos.
- Backend http://127.0.0.1:3210 atualizado com codegen desabilitado; endereço https://padaria.local:5173/?v=545 abriu a entrada. Nenhum login, pagamento, cobrança, cadastro ou impressão real usado como teste.
- npm run guard:all: PASSOU (baseline, decisões, escopo, arquivos protegidos, staging, fonte física e primitivos).

## Evidências

Pasta externa qa-recebiveis-545: baseline-inicial.json e controles DEC544 preservados; before/; final-tests.json; baseline-cash.json; final-live-updates.json; cash-entry.json; thermal-tests.log; types.log; lint.log; deploy-local.log; screenshots de mobile/desktop e extrato com assinatura. O preview contém somente dados fictícios em memória.

Sem staging, commit ou push. A prova física de papel permanece para a instalação da Elgin i9 no Caixa.
