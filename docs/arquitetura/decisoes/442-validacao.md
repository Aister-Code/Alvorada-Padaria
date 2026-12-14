# Validação DEC-CATALOGO-442

Decisões: DEC-CATALOGO-442, DEC-CATALOGO-440, DEC-CATALOGO-441 e DEC-CATALOGO-439.

## Lacunas confirmadas e resultado

A tela Servidos continuava com cartões antigos em duas colunas e caixa interna de total, apesar da proposta preservada também definir fichas limpas para essa fila. Faltavam os atalhos Mapa de mesas/Servidos no menu único e o retorno de Servidos ao mapa. Não foi atribuída uma falha de cache ao print repetido.

Servidos agora usa apresentação opt-in dos componentes canônicos, Lista inicial e preferência própria. Mesa, cliente, pedido/área, itens, total e chevron formam a ficha sem caixa interna. Impressão, histórico, correção/troca e solicitação de cancelamento permanecem no menu canônico vertical, sem ampliar suas condições de acesso. Expandir revela os itens diretamente, com consultas privadas lazy e total preservado.

O menu de Mesas oferece Mapa de mesas e Servidos. Em Servidos, o retorno abre o mapa e o rodapé sequencial antigo não ocupa a tela. Prontos/Concluídos continuam acessíveis pelo seletor. Outras filas, mapas e preferências conservam seu comportamento. O mapa continua usando apenas mesas ativas e comandas existentes; exemplos não criam mesas nem pendências.

## Verificações

- OrderQueueLayout: 11 testes passaram, incluindo isolamento da preferência de Servidos em relação às outras filas.
- OrderSummaryCard: 32 testes passaram, incluindo ficha limpa, total único, leitura lazy e expansão em Lista/Grade, dia/noite.
- InlineOrderSection: 19 testes passaram, incluindo abertura dos itens por um único chevron. A configuração jsdom desse teste recebeu o mock de viewport necessário; nenhum teste foi removido.
- OrderActionsMenu: 77 testes passaram, incluindo menu vertical, impressão/histórico e preservação de solicitação de cancelamento sem conceder cancelamento direto.
- Presencial: 36 testes passaram, incluindo menu/retorno ao mapa, etapa Concluídos pelo seletor e nenhuma mutação ao navegar. Total: 175 testes.
- TypeScript tsc -b: passou. ESLint dos arquivos alterados: executado. Prettier: conferido.
- Preview 442 usa componentes reais, leituras ilustrativas e bloqueia escritas. Abre em Servidos, reproduzindo a entrada do print, com A corrigir · 0. Foram conferidos os dois temas, a entrada no mapa pelo menu e pelo retorno, e a volta a Servidos.
- Mobile 320 px com leitura ampliada: sem transbordamento horizontal, valores escalados, áreas de toque de 44 px e faixa de resumo transparente. Capturas finais em 390 px.
- npm run guard:all: resultado final em guard-final.log. Linha de base, escopo, protegidos e staging conferidos em scope-proof.json.

## Evidências e limites

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa442: before.json, previous-task.yaml, tests-layout-final.log, tests-card.log, tests-section-final.log, tests-actions.log, tests-page.log, types-status.log, lint.log, format.log, guard-final.log, mobile-metrics.json, servidos-dia-noite.png, mapa-dia-noite.png, acoes-ficha.png, browser-errors.json e scope-proof.json. A primeira tentativa de worker não iniciou no prazo sob pressão de memória; após encerrar somente prévias antigas de teste do agente, as suítes foram executadas integralmente com sucesso.

Preview: https://padaria.local:5173/.codex/qa/442-mobile.html. O celular autenticado do usuário não foi operado remotamente. Nenhum pedido, valor, mesa, credencial, correção ou pagamento real foi alterado. A troca dos pedidos #000007/#000008 permanece para execução posterior. Sem staging, commit ou push.
