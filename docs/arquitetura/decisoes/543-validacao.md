# Validacao DEC-CATALOGO-543

Decisao usada: DEC-CATALOGO-543, aprovada diretamente pelo usuario, com autorizacao explicita do contrato e baseline. Fonte: DEC-CATALOGO-543-fonte.md e proposta preservada em 543-proposta-aprovada.html. Escopo: 23 caminhos permitidos e 3295 protegidos. A baseline capturada permanece identica, e os controles anteriores da DEC542 estao arquivados nas evidencias.

## Resultado implementado

Impressora e numero usam o seletor de impressao existente. O numero, ID/nome e horario aparecem nessa ordem; o relogio continua no lado direito e abre o detalhe canonico. A expandida preserva a data. O marcador ClipboardList aparece uma unica vez no inicio de toda a lista, inclusive no slot usado pelo checklist. Entrega mantem os valores sem motinha; o icone fica na identidade unica do entregador, com editor discreto.

As alteracoes estao nos componentes compartilhados operacionais de Delivery, Balcao, Mesas e Encomendas. A comanda de Mesas usa o horario factual dos dados se o pai nao o fornece explicitamente. O catalogo publico e os rascunhos mantem o cabecalho anterior. Nao foram modificados backend, pagamentos, taxas, regras de prazos ou permissoes.

## Validacoes automatizadas

- Baseline anterior: 249 testes aprovados em cinco arquivos, antes da edicao.
- Regressao dos cinco componentes: 266 aprovados. Os 14 erros da primeira execucao foram expectativas da representacao antiga (prefixo # e data/hora em texto combinado) e dois casos novos com visualizacao inicial incorreta no teste. Ajustadas essas expectativas visuais, preservando todas as verificacoes financeiras.
- Revalidacao integral final de OrderSummaryCard apos o fallback factual: 125 aprovados.
- Integracao final selecionada em OrderSummaryCard, dispatch e OrderServiceIndicator: 27 aprovados, 242 fora do filtro DEC543|DEC542|DEC525. Inclui os cenarios reais em memoria de Caixa/troco da DEC542; nao representa a suite completa de dispatch.
- Tipos: sete arquivos de runtime/QA no escopo, zero diagnosticos. Nao e um build global do repositorio.
- Prettier e ESLint: aprovados para os 12 arquivos TS/TSX/CSS alterados, conforme logs finais.
- Guard final: APROVADO, exit code 0. Resultado integral em guard.log; codigo em guard-exit-code.txt.

## Verificacao visual e de acesso

Preview nativo isolado em memoria, reutilizando os componentes reais. Conferidos Delivery dia, desktop, mobile estreito e noite/fonte ampliada. A geometria observada confirmou um marcador para quatro itens, zero icones na taxa e uma identidade/icone de entregador. Impressora com altura de 44 px, temporizador de 44 x 44 px e CTAs com alturas iguais. Em noite, cabecalho com largura e scrollWidth de 246 px, sem transbordamento.

Abrir a impressora nos dois estados exibiu Producao por posto, Pedido para conferencia, Recibo e Ambos; fechar retornou a mesma ficha sem emissao. O relogio abriu o detalhe nativo; o fixture sem prazo configurado continuou neutro, sem inventar previsao. Os quatro contextos compartilhados e a preservacao do catalogo publico tambem foram cobertos por testes automatizados.

O atalho https://padaria.local:5173/ respondeu por HTTPS com certificado local validado, HTTP 200 e os componentes atualizados. Essa verificacao foi feita no computador; nao afirma teste fisico no celular ou na impressora.

Evidencias: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-543

Nenhum pedido, pagamento, impressao real, staging, commit ou push foi realizado nesta tarefa. O historico de alteracoes anteriores permanece na baseline.
