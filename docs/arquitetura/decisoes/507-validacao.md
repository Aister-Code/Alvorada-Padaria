# Validação DEC-CATALOGO-507

Pagamento mostra o protocolo abaixo do título uma única vez e o cliente no corpo. O formulário canônico apresenta uma forma inicial, seletor nativo com os quatro métodos existentes, Valor a receber editável e Adicionar forma que cria somente linha vazia. Sem troco usa o marcador quadrado canônico; desmarcar preserva dinheiro efetivamente recebido, troco, equipamentos/referência e validações.

A instrução humana mais recente substitui somente a restrição de etapa para recebimento: o operador autorizado recebe em Abertos, Em preparo, Prontos ou Entregues sem alterar a etapa física. Sessão, papel, função por unidade, vínculo do entregador, unidade e totais continuam verificados. Cancelados, pedido inexistente/inválido e encerramento financeiro legado sem recibo factual continuam bloqueados. O checkout público mantém sua previsão separada de recebimentos reais.

Comanda aberta pode receber conteúdo persistido antes de enviar rodada. Receber não registra a rodada, prepara item, confere, fecha nem libera a mesa. A validação de encerramento continua exigindo fechamento e rodadas registradas. Após recebimento em aberta, inclusão/envio de novo consumo e solicitação explícita de fechamento continuam disponíveis; edição direta de linha recebida e reabertura de comanda já recebida mantêm os bloqueios anteriores. O teste de integração paga, adiciona novo consumo, paga o acréscimo, registra explicitamente a rodada e solicita fechamento posteriormente.

Preservados da DEC506: lote atômico, rollback integral, tentativa durável/idempotência mesmo com resposta perdida, leitura factual antes de resetar o parcial, próximo valor vazio, dois pulsos laranja sem foco/teclado, back e retorno ao quitar com Pago. Preferência de pagamento não representa valor recebido.

## Verificações

- 245/245 testes aprovados em 11 arquivos, cada relatório JSON verificado por success, contagem e caminho real da suíte. Incluem autorização por papel/função/unidade, estados operacionais, negação de fechamento prematuro, dinheiro/troco/equipamento, parcial, parcelas, retry, atomicidade, cabeçalho e continuidade de Mesas. A suíte protegida OrderPaymentDetails e a suíte de mesas foram executadas sem edição.
- O novo teste de Mesas inicialmente esperava que os controles de edição sumissem; o componente canônico os mantém desabilitados. A expectativa foi corrigida para verificar que todos continuam bloqueados, sem mudar a implementação nem retirar a proteção.
- TypeScript, ESLint e Prettier dos arquivos afetados passaram. Guard obrigatório: npm run guard:all aprovado; guard-all.log.
- Prova visual em memória: Balcão/Abertos, 360px/dia, total R$ 120,00. Receber R$ 50,00 deixou R$ 70,00 pendentes e o próximo valor vazio. Back voltou à mesma ficha; receber os R$ 70,00 restantes retornou ao topo com Pago. Abertos permaneceu 3, Em preparo 0 e Confirmar pedido continuou disponível. Número único abaixo de Pagamento.
- Mesas em 320px/noite/fonte ampliada: comanda aberta, pedido em preparo, parcial de R$ 20,00 e quitação de R$ 40,00. Pagamento recolheu ao quitar e conservou Pago; Em preparo permaneceu 1, Prontos 0, sem liberar/fechar a mesa ou concluir preparo. A mesma ficha também foi conferida no desktop de 1280px, sem transbordamento horizontal.
- Baseline original preservada: mesmos hashes/entradas, data, branch e HEAD. A emenda necessária para continuidade de Mesas acrescentou somente três arquivos, antes de editá-los e após verificar seus hashes originais; alterou somente vinculação/integridade do contrato. Nenhuma recaptura para absorver alterações.
- Sincronização local: concluída com cópias SQLite consistentes antes/depois, codegen desativado e hashes de ambiente/schema/gerados preservados. Nenhum pagamento comercial ou comando de negócio foi executado na base real.
- Atalho: https://padaria.local:5173/?v=507 e cinco módulos responderam HTTP 200 com certificado validado. A origem instalada permanece a mesma; não se afirma controle remoto do cache do aparelho.

Decisões usadas: DEC-CATALOGO-507, DEC-CATALOGO-506, DEC-CATALOGO-505 e DEC-CATALOGO-495. A regra humana de acesso substitui apenas a antiga limitação por etapa da DEC473/506. Evidências: C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-pagamento-autorizado-507. Sem staging, commit ou push.
