# DEC-CATALOGO-356 — validação

Fonte: DEC-CATALOGO-356-fonte.md e contrato .codex/current-task.yaml. Decisões reutilizadas: DEC-CATALOGO-355, 354, 351, 343 e 338; autorizações posteriores de edição/cancelamento preservadas.

## Implementação

1. Exclusão na linha do item com confirmação e permissão por colaborador/unidade. Guard no servidor inclusive quantidade zero; edição/solicitação gerencial anterior conservada.
2. Permissão opcional removeOrderItems, configurada pelo gerente na mesma ficha de funções; concessão/revogação/versionamento e autoria existentes.
3. Substituição no mesmo editor/transação; último item orienta substituir ou usar cancelamento do pedido existente. Variáveis/observações permanecem no editor canônico.
4. Pagamento com chevron canônico e descrição resumida; escolha editável antes de recebimento, sem reescrever transações reais.
5. Plano com 2 a 10 formas e recebimento parcial independente. Valores inteiros em centavos, máximo do saldo, retry/nonce e versão; cada parte confirmada permanece quando a próxima falha.
6. Histórico, comprovante e relatório por forma; venda/baixa únicas após saldo zero. Devoluções parciais seguem pendências e conferência existentes. Opção escolhida não equivale a recebimento.
7. Reuso em catálogo, Delivery, presencial/mesas/comandas/PDV, Caixa Matriz e Filial; leitura de produção/conferência preservada. Filial conserva desconto antes do primeiro recebimento e fica na fila até conferir o total.
8. Total / Recebido / Falta pagar no PaymentControl compartilhado, destaque laranja do restante e verde em saldo zero, tokens de fonte canônicos, quebra responsiva e temas dia/noite. A confirmação no Caixa permanece separada.

## Evidências

Artefatos locais na pasta qa356 da sessão. Testes usam exclusivamente bancos fictícios e DOM; nenhum pedido/usuário real é editado.

- backend: 108 aprovados (exclusão autorizada, parcelas, isolamento, idempotência, sobrepagamento, preservação da primeira parte, devoluções e conferência).
- catálogo/comprovantes/projeções: 60 aprovados; inclui chave financeira pdv canônica no resumo presencial e parcelas somando o total do comprovante.
- permissões/produção/compatibilidade/contabilidade: 62 aprovados.
- regressões de cards, mesas/presencial, devoluções e avisos: 153 aprovados.
- telas de edição/pagamento/checkout/caixa: 162 aprovados, incluindo DOM dia/noite e resumo Total / Recebido / Falta pagar. Total final das cinco baterias: 545 testes aprovados.
- tipos app/backend, ESLint, Prettier e build aprovados; guard:all aprovado.
- Auditoria inicial da execução: nenhum arquivo fora de allowed_files alterado, nenhum staging, alterações anteriores preservadas.

Ativação concluída em http://127.0.0.1:3210: exportação completa com storage antes/depois em qa334/356-before-data.zip e 356-after-data.zip; dry-run comprovou ausência de remoção de índices; código gerado/typecheck desativados no deploy pois os tipos foram validados separadamente. Comparação canônica: 213 entradas em cada exportação, 106 tabelas de documentos, 810 documentos antes/depois, conteúdo integral idêntico e IDs de tabelas preservados. Nenhuma alteração em .env.local, configuração, schema ou arquivos gerados pela CLI. Provas: activation-proof.json, dry-run-proof.json e export-comparison.json na qa356. Não foi feita publicação HTTPS, commit ou push. Validação DOM nos dois temas; impressão física, operação bancária e conferência visual no celular real não foram executadas nesta tarefa.

Verificação pós-ativação: endpoints orderPayment/detail, orderPayment/report e finance/queue instalados, credencial fictícia recusada/validador de ID ativo; zero mutações de aplicação. Raiz e módulos App, OrderPaymentDetails, PaymentControl e PaymentAllocationEditor retornaram HTTP 200. Auditoria final: 58 arquivos permitidos alterados, zero alterações fora do escopo e staging vazio. Não houve navegação automatizada nas URLs locais, nem alegação de inspeção visual do navegador.
