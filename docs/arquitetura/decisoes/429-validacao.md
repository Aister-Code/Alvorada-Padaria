# DEC-CATALOGO-429 — Validação

Data: 22/10/2026. Decisões usadas: DEC-CATALOGO-429; preservação das DEC-CATALOGO-428 e DEC-CATALOGO-427.

## Alteração

- ManagerSummary usa o título canônico de página: 22 px × --catalog-text-scale, negrito 800 existente, cor herdada. Os títulos dos setores e os demais tokens permanecem iguais.
- OrderQueueViewControl apresenta Lista e seu ícone antes de Grade e seu ícone. Seleção, callbacks, alvos de toque e persistência permanecem iguais.
- O diff funcional foi comparado com os arquivos anteriores à tarefa. Entrada em Lista, setores recolhidos, conversas, contornos e regras dos pedidos preservados.

## Verificações concluídas

- Vitest: 2 arquivos, 21 testes aprovados, incluindo a ordem Lista/Grade nos controles controlado e persistente, independência das preferências, rascunhos e comportamento do painel.
- ESLint dos quatro arquivos de código/teste alterados: aprovado.
- Prettier dos arquivos de código, teste e fixture: aprovado.
- Componentes reais na fixture local, sem sessão ou escrita em dados: Lista antes de Grade e selecionada na entrada; setores recolhidos nos dois temas. Alternância para Grade conferida nos dois temas.
- Medidas reais do título no navegador: normal 22 px, pequena 20,68 px, grande 23,76 px; peso 800 em todos os casos. Cor igual à herdada do elemento pai em dia e noite.
- Mobile de 320 px com escala grande: título e seletor visíveis nos dois temas. Comparação final de 360 px retorna à Lista com setores recolhidos.
- Evidências externas em C:/Users/aiste/AppData/Local/AlvoradaERP/qa429/: tests.log, lint.log, prettier.log, scales.json e capturas mobile.

## Fechamento

- Build TypeScript + Vite: aprovado. Mantido o aviso existente de tamanho do bundle, sem impedir a compilação.
- npm run guard:all: aprovado em todas as verificações de baseline, decisões ativas, copy, escopo, arquivos protegidos, staging, fonte física do catálogo e primitivas visuais.
- Preview principal https://padaria.local:5173/ recarregado e acessível. A aba deste chat permanece na tela de login; a validação visual do painel usa os componentes reais na fixture local de apresentação, sem alterar credenciais. Fixture: https://padaria.local:5173/.codex/qa/429-mobile.html.
- Contrato e baseline capturados antes das alterações funcionais. Auditoria final comparada com task-start.json: somente arquivos autorizados; nenhuma alteração em arquivos protegidos ou fora do escopo. HEAD e branch preservados, staging vazio. Sem commit ou push.
