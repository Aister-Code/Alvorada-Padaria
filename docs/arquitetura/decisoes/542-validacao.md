# Validacao DEC-CATALOGO-542

## Implementacao

Decisao aprovada: DEC-CATALOGO-542, conforme DEC-CATALOGO-542-fonte.md e 542-proposta-aprovada.html. Contrato e baseline da DEC541 foram arquivados antes da captura da DEC542 em 03/11/2026, sem substituir os hashes da captura original.

O apoio de troco da acao de Entrega passou para o host canonico em largura completa, acima da linha de acoes. O resumo financeiro desse apoio fica oculto quando ja existe o resumo da ficha. A coluna do CTA conserva somente os controles da etapa; Adicionar itens deixa de ser esticado pelo financeiro. O uso independente e os controles do menu conservam seu comportamento.

O rotulo financeiro passou de Itens para Subtotal. Conforme complemento direto aprovado pelo usuario, o contorno externo passou a laranja de 3 px nas fichas operacionais recolhidas e expandidas, com equivalente noturno e pintura interna que conserva dimensoes, margens e divisorias. Delivery, Balcao, Mesas e Encomendas usam o mesmo componente. Rascunhos e catalogo publico mantem suas apresentacoes.

O editor de entregador usa a aparencia simples do EditIconButton canonico, com lapis, area de toque de 44 px e foco; os outros editores conservam sua aparencia contextual. Nenhum calculo financeiro, permissao, dado real ou funcao de backend foi alterado.

## Verificacoes

- Cenarios novos DEC542: **22 aprovados em 3 arquivos**, 244 testes fora do filtro nao executados nessa rodada. Incluem 16 combinacoes de contexto, dia/noite e parcial/sem parcial, apoio real de troco fora das acoes e mutacao com versao, fingerprint e operationId preservados; contorno por contexto e editor canonico simples. Log: cenarios-finais.log.
- Regressao integral dos quatro componentes diretamente alterados: **132 aprovados em 4 arquivos**, sem falhas. Log: regressao-componentes.log. Ha sobreposicao com os cenarios anteriores; os numeros nao representam testes distintos somados.
- Tipos dos **6 arquivos TS/TSX de aplicacao autorizados: zero diagnosticos**. types.json e types.log. Nao equivale ao build completo do repositorio.
- Prettier nos 12 arquivos TS/TSX/CSS alterados e ESLint nos TS/TSX correspondentes: aprovados. prettier-final.log e eslint-final.log.
- `npm run guard:all`: **aprovado, codigo 0**. Baseline, contrato, decisoes ativas, escopo, arquivos protegidos, staging vazio, copy, fonte do catalogo e primitivos canonicos validados. Resultado preservado em guard.log e guard-exit-code.txt.

## Falhas anteriores preservadas

Antes de editar, a rodada dos cinco arquivos relacionados teve **203 aprovados e 50 falhas em 253 testes**. As 50 falhas estavam em dispatch.test.tsx, com fixtures/mocks antigos, incluindo data.map is not a function em caminhos de impressao/historico. Os outros quatro arquivos passaram. O log anterior integral foi preservado em testes-anteriores.log. Nao foi declarada aprovacao da suite inteira, nem foram alterados os testes antigos para esconder essas falhas. Os novos cenarios de integracao passaram com o componente real de troco.

## Conferencia visual e medidas da entrega inicial

Preview usa componentes reais e Convex somente em memoria em 127.0.0.1:5254. Cliente/endereco e valores sao demonstrativos. Nenhum pagamento, alteracao de pedido ou entrega foi feito na base real.

- Mobile dia: Subtotal R$ 120,00, entrega R$ 3,00 e total R$ 123,00; entregador sem caixa, CTAs lado a lado e contorno externo. mobile-dia-cta.png.
- Mobile estreito, noite/texto ampliado: parcial R$ 50,00 e saldo R$ 73,00 preservados; sem distorcao das colunas. mobile-noite-parcial-320.png.
- Desktop dia/parcial: financeiro acima das acoes. Os dois botoes mediram 315 x 44 px, na mesma coordenada vertical; editor do entregador 44 x 44 px, fundo transparente e borda 0; outline externo 2 px. desktop-dia-parcial.png e desktop-geometria.json.

Diretorio: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-542.

## Atalho local e preservacao

https://padaria.local:5173/ respondeu com os quatro componentes atualizados, status HTTP 200 e TLS validado pela CA local esperada. Evidencia: local-shortcut-source.json. Esta verificacao confirma o servidor do atalho; nao simula acesso pelo aparelho fisico. Nao foi necessario deploy de backend.

Escopo: 21 caminhos autorizados e 3290 protegidos. Contrato e baseline anteriores arquivados. Sem staging, commit ou push. Os dados, medidas e espacamentos sem relacao com o ajuste foram preservados.

## Complemento — contorno reforcado nos dois estados

Pedido direto posterior registrado em DEC-CATALOGO-542-fonte.md. Sem ampliar a lista de arquivos, alterar o contrato ou recapturar a baseline original. O estado anterior ao complemento foi preservado em contorno-reforco/baseline-antes-reforco.json e before/.

- Contorno canonico de 3 px, laranja quente #d47a42 no dia e #efa063 na noite, nos estados recolhido e expandido das fichas operacionais comuns. Rascunhos mantem sua identificacao propria.
- Suite integral OrderSummaryCard.test.tsx: **119 aprovados**, incluindo os quatro contextos nos dois estados. Log contorno-reforco/testes.log.
- Prettier e ESLint nos tres arquivos de aplicacao/teste/CSS alterados: aprovados. Nao houve mudancas financeiras, de permissao ou de navegacao.
- Conferencia visual mobile noite/texto ampliado e desktop dia, recolhido e expandido. Evidencias mobile-noite-recolhida.png, mobile-noite-expandida.png, desktop-dia-recolhida.png e desktop-dia-expandida.png na subpasta contorno-reforco/.
- Geometria desktop comparada com a entrega inicial: mesma largura de ficha 672 px, mesmo posicionamento e botoes 315 x 44 px nas mesmas coordenadas. Apenas a pintura do contorno mudou de 2 para 3 px, com offset interno -3 px. Evidencia geometria-desktop.json.
- Atalho https://padaria.local:5173/ validado por TLS e servindo o CSS de 3 px; evidencia contorno-reforco/local-shortcut-source.json.
- Nova execucao obrigatoria de `npm run guard:all`: **aprovada, codigo 0**, registrada em contorno-reforco/guard.log e guard-exit-code.txt; resultado tambem em 542-auditoria.json.
