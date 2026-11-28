# DEC-CATALOGO-352 — Fechar aviso de erro

Status: approved_later. Pedido verificavel do usuario em 14/10/2026:

> quando pede pra confirmar o cancelamenteo sem informar o motivo, a mensagem que aparece nao tem x para fechar. ajuste por gentileza e enumere as elegiveis. obs.: nao esta aparecendo o valor, qual o motivo? o valor nao esta lancado no caixa ainda, correto?

## Escopo autorizado

Incluir X no aviso persistente de erro/validacao compartilhado, fechando apenas o aviso. Reusar HeaderSurfaceCloseButton canonico de catalog/page.tsx:5483 e extrair o mesmo controle para modulo independente, com reexportacao compativel; evita ciclo entre pagina e feedback. Preservar comportamento visual do controle e DNA dia/noite; rotulo acessivel especifico para aviso. Dar eventos de ponteiro ao controle e manter acessibilidade/foco dentro da ficha modal que publicou o erro, sem perder rascunho, responsavel, motivo ou realizar cancelamento ao fechar mensagem.

Elegiveis verificaveis por useCatalogOperationFeedback: OrderChanges (cancelamento e edicao de pedidos), OperationalItemEditor, OrderConfiguredItemEditor (todas fichas de produtos incluindo pizzas), OperationalProductPicker (adicao), CancellationSettings e venda/page (erros de venda). A correção canonica alcanca os mesmos consumidores em todos os contextos autorizados, temas e escalas. Sucesso/informacao temporarios conservam tres segundos; loading nao tem fechamento que sugira cancelamento de operacao; alerta persistente de aprovacao gerencial da DEC351 nao e esta mensagem de validacao e permanece ate decisao.

## Evidencias locais / valor e caixa

- CheckoutSaveFeedback.tsx:41-103 renderiza erro com role alert e cores vermelhas, sem onDismiss ou controle; wrapper pointer-events-none. Provider:110-129 limpa erro ao desmontar dono, mas so temporiza success/info. Falta X e callback protegido por owner/token.
- OrderChanges.tsx:273-277 calcula total previsto zero quando nao ha itens ativos; submit:318-337 exige motivo minimo tres caracteres e publica aviso, sem mutacao se invalidacao.
- OrderChanges.tsx:628-633 apresenta Total previsto (projecao apos cancelamento), nao valor original nem saldo recebido. Pergunta sobre valor sera respondida sem alterar projecao/precos por inferencia.
- financeHelpers.ts:32-43 le orderFinancialRecords por ordem. finance.ts:99-111 retorna record e saldo separado do total; 579-675 exige confirmacao receive e armazena receipt factual. Metodo credito na entrega nao comprova recebimento. Sem identificar/consultar registro do pedido, nao concluir que ele esta ou nao lancado no caixa.

## Validacao e limites

Teste de cancelamento sem motivo: X fecha apenas aviso, ficha e rascunho permanecem e nenhuma mutacao ocorre. Testes de erro em modal real (ponteiro/teclado, sem fechar painel), dia/noite/escala, operacao antiga nao apaga aviso novo, fallback, erros subsequentes e sucesso/loading intactos. Tipos app, build, lint, formatacao e npm run guard:all; baseline suja preservada, auditoria de escopo e staging. Sem alteracao backend/dados/configuracao/permissoes/precos/copys de cancelamento, sem cloud/HTTPS, commit ou push.
