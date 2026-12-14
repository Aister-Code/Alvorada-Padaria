# DEC-CATALOGO-446 — Validação

## Resultado

Decisão implementada: DEC-CATALOGO-446. Preservadas DEC-CATALOGO-445 (edição, configurações, quantidades, histórico e financeiro), DEC-CATALOGO-444 (fluxo operacional), DEC-CATALOGO-443 (comanda vazia) e DEC-CATALOGO-440 (mesas).

- Busca ocupa uma linha inteira no componente compartilhado do PDV e Mesas. Busca vazia não mostra sugestões, quantidade nem Adicionar; a primeira letra/número revela os controles abaixo. Seleção explícita, quantidade válida e configuração pronta são necessárias antes de incluir.
- Produto selecionado permanece pelo nome no campo de busca. Quantidade 01 recebe foco e seleção; subtotal do CTA usa preço da seleção canônica e o cálculo de unidades/kg existente. Preços definitivos e total continuam resolvidos pelo servidor.
- Adicionar/Enter confirma uma vez. Sucesso limpa, recolhe a faixa e retorna o foco à busca. Falha mantém seleção, quantidade e opções. Limpar a busca remove a seleção pendente; quantidades inválidas não são enviadas.
- Cupom e Itens da mesa compartilham o mesmo componente, separado por filete neutro, com total e ações abaixo. Ações de confirmar/enviar/solicitar fechamento aguardam a inclusão ou limpeza da seleção pendente.
- Mantidos os configuradores, a edição/retirada pela linha, o histórico e os controles financeiros. PDV continua com Confirmar pedido e revisão; Mesas continuam com envio da rodada e fechamento próprios. Não foi implementado o recebimento ilustrativo do protótipo, nem um teclado próprio.

## Verificações

44 testes distintos aprovados em cinco arquivos:

- OperationalSaleEntry.test.tsx: 3 — revelação ao digitar, seleção, foco/01, recolhimento e sucesso, falha/repetição, quantidade inválida e limpeza liberando a confirmação.
- OperationalSaleReceipt.test.tsx: 3 — linha editável, subtotal, falha preservando rascunho e retirada com motivo quando exigido.
- OperationalQuantityField.test.tsx: 2 — quantidade digitável e regras de unidade/peso.
- TablesPanel.test.tsx: 28 — configuração, inclusão e recuperação, mesas/comandas e fechamento sem consumo.
- src/pages/venda/cart.test.tsx: 8 — revisão, edição/retirada, recuperação, opções e confirmação.

Execução com um worker: limite inicial de inicialização de workers excedido; a execução sequencial eliminou essa falha de infraestrutura. Os testes de Mesas foram ajustados para diferenciar Adicionar de Adicionar produto. Os 36 testes dos componentes/Mesas passaram; os 8 testes do PDV passaram em execução isolada com limite de 20 segundos após uma execução atingir o limite inicial de 5 segundos no primeiro teste. Nenhuma asserção foi retirada para obter aprovação.

TypeScript `tsc -b`, ESLint dos arquivos alterados, Prettier e `npm run guard:all`. Logs e capturas em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa446-implementation/`.

## Preview mobile

https://padaria.local:5173/.codex/qa/446-mobile.html?frame=day

Telas reais VendaPage e TablesPanel com adaptador local, dados demonstrativos e escritas reais bloqueadas. Alternar pelos botões PDV, Mesa 12 e Dia/Noite. Testes no navegador: 15 pães a R$ 1,00 = R$ 15,00; 8 leites a R$ 4,00 = R$ 32,00; comanda total R$ 47,00. Conferidos foco/01, recolhimento, envio bloqueado com seleção pendente e liberado após adicionar, temas e busca inteira. Largura interna de 304 px sem transbordamento horizontal: quantidade e Adicionar na mesma linha abaixo da busca. O teclado é nativo no dispositivo; não simulado dentro do ERP.

## Escopo

Linha de base original antes das alterações: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa446-implementation/before.json`. Contrato DEC446 e baseline oficial antes das edições funcionais. Comparação independente registrada em `final-scope.json`. Nenhuma função do backend, credencial, conexão, regra financeira ou registro real foi alterado. Sem staging, commit ou push.
