# Validação DEC-CATALOGO-441

Decisões: DEC-CATALOGO-441, DEC-CATALOGO-440, DEC-CATALOGO-439 e DEC-CATALOGO-432.

## Resultado

O print do celular mostrava a fila Servidos, não o mapa de ocupação aprovado. O painel real de Pedidos agora oferece Mapa de mesas antes das etapas no setor Mesas expandido, em Lista e Grade. A ação reutiliza onNavigate("mesas") do App, que já inicia PresencialPage em initialView=mesa sem initialStage. Servidos continua com destino served/mesa e contagem original; não foi transformado em mapa.

A instância interna de Presencial reinicia quando o destino externo muda, além de credencial/unidade. Isso evita reaproveitar a fila anterior em uma entrada geral. A alternância local pelo seletor permanece independente.

## Verificações

- catalogNavigation.test.tsx: 15 testes passaram, incluindo o caminho real do Dashboard para onNavigate("mesas") e Servidos para onOpenOrders sem mistura de destinos.
- ManagerSummary.test.tsx: 13 testes passaram, incluindo Mapa primeiro em Lista/Grade sem contagem fictícia, etapas e totais preservados.
- presencial/page.test.tsx: 35 testes passaram, incluindo fila Servidos → nova entrada geral no mapa → Servidos pelo seletor com mesma credencial e sem mutação.
- TypeScript tsc -b: passou. ESLint nos sete arquivos TSX do escopo: passou. Prettier nos arquivos editados: conferido.
- Preview 441: componentes canônicos reais com leituras ilustrativas e escritas bloqueadas. Percurso Pedidos → expandir Mesas → Mapa de mesas validado nos dois temas; Servidos manteve os dois pedidos de R$ 33,00 e voltou ao mapa pelo seletor.
- Mobile 320 px com leitura ampliada: ação Mapa de mesas com 44 px de altura e sem transbordamento horizontal em ambos os temas. Mapa final aberto em 390 px e leitura normal. Console do preview sem erros.
- npm run guard:all: execução final e resultado no arquivo externo guard-final.log.

A primeira tentativa de testes com threads não iniciou o worker no prazo do ambiente. As três suítes foram executadas integralmente com forks e terminaram com código zero, sem excluir testes.

## Evidência e limites

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa441: before.json, previous-task.yaml, tests-navigation-final.log, tests-summary.log, tests-page.log, types-status.log, lint.log, format.log, guard-final.log, mobile-entry-metrics.json, browser-errors.json, mobile-dia-noite.png e scope-proof.json.

Preview atualizado: https://padaria.local:5173/.codex/qa/441-mobile.html. Para acessar no celular real: Pedidos → Mesas → Mapa de mesas; na fila atual, Servidos ▾ → Mapa de mesas. O acesso autenticado do telefone não foi operado daqui. Contagens e mesas reais dependem dos registros existentes; A corrigir · 0 não foi alterado artificialmente. Nenhum atendimento, valor, correção, mesa, pagamento ou credencial foi modificado. Sem staging, commit ou push.
