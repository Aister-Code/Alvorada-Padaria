# DEC-CATALOGO-348 — Leitura do card e historico compacto

Status: approved_later. Aprovacao: 14/10/2026.

## Fonte e aprovacao

O usuario enviou a captura codex-clipboard-2484c920-851e-4951-8008-8710fed0af42.jpg e pediu solucoes para quatro pontos: divisorias entre data/hora e contato, e contato e pagamento; quantidade abaixo do titulo Pedido; palavra Retiradas duplicada na expansao; chevron para detalhes de cada edicao no historico. A captura foi preservada em qa348/reference.jpg.

A proposta respondida enumerou quatro ajustes: mesmas divisorias existentes; Pedido # na primeira linha e quantidade intacta na segunda com adicionar/editar/chevron a direita; uma unica indicacao Retiradas preservando cada metade da pizza; historico com resultado/autor/data/hora sempre visiveis, detalhes sob chevron e destaque canonico, mantendo acoes de autorizacao pendente visiveis. Valores antes/depois aparecem quando mudaram; detalhes sao o snapshot registrado, nao um diff inferido. Elegiveis internos compartilhados de Delivery/Todos, balcao/mesas, producao, conferencia/cestinhas, entregas, financeiro e historico no menu; Retiradas nos demais resumos do mesmo componente. Dia/noite, mobile/desktop, preservando fontes, acoes e regras. O usuario respondeu "implemente".

Esta aprovacao autoriza registrar esta decisao/contrato/linha de base e aplicar os quatro ajustes. Sem alteracoes de backend, banco, permissoes, precos, autenticacao, configuracao de produtos, publicacao, staging, commit ou push.

## Evidencias verificaveis da fonte anterior

- OrderSummaryCard.tsx:204-242 fornece os tokens canonicos de divisoria e escala interna, cabecalho com nome/hora/ferramentas e OperationalOrderFacts. Preservar esse componente e suas fontes.
- OperationalOrderFacts.tsx:39-76 agrupa telefone/pagamento sem divisorias. Reutilizar order-card-divider; manter tel:, descricao completa, troco e condicoes de ausencia de dados.
- InlineOrderSection.tsx:32-49 mistura protocolo e resumo em spans inline, separando a contagem em linhas imprevisiveis. Apenas title Pedido recebe resumo em linha propria, intacto; demais secoes conservam apresentacao. Acoes e chevron continuam independentes com mesma semantica.
- preparationRecipe.ts:53-66 atribui label Retiradas ao grupo comum; OrderItemCard.tsx:99-113 imprime o titulo do grupo e o prefixo Retiradas:. Corrigir duplicidade apenas na apresentacao canonica, conservando removals/additions/labels distintos (metades e Pizza inteira), composicao e observacoes. Nao mudar recipe/snapshots nem regras de preparo.
- OrderChangeHistory em OrderChanges.tsx:687-719 reutiliza Decision, que exibe change.items inteiros e autorizacao (:774-856). Compactar explicitamente apenas quando usado como historico. Reutilizar InlineOrderSection e seu estado recolhido/destaque aprovado. Preservar status/autor/hora, decisoes distintas e acoes pendentes fora do expansor; leitura integral atual na tela administrativa de decisao permanece.
- changes.detail retorna ate os ultimos cem registros existentes; nao reduzir novamente nem criar contador global. change.items e o snapshot resultante, nao prova de quais campos mudaram. Backend protegido.

## Validacao aprovada

DOM/tipos/testes das divisorias entre dados condicionais, contagem linha propria nas escalas/tamanhos, preservacao das acoes/protocolo, deduplicacao literal de Retiradas em produtos e labels das pizzas, expansao independente de cada registro, detalhes somente ao abrir e acoes de autorizacao pendente/replay inalteradas. Executar tipos/build/lint/format pertinentes e npm run guard:all. Sem pedidos reais editados nem conferencia visual alegada em aparelho real.
