# DEC-CATALOGO-431 — Validação

Data: 22/10/2026. Decisão aplicada: DEC-CATALOGO-431. Base preservada das DEC-CATALOGO-430, DEC-CATALOGO-429 e DEC-CATALOGO-428, com o espaço inferior de 16 px atualizado para os 8 px aprovados.

## Aplicação

- AlvoradaLogo icon/md com 44 px e altura proporcional, 12 px até o perfil. Arte e componente da marca protegidos, sem alteração. DashboardHeader reserva espaço legível ao perfil e usa o flex-wrap existente quando necessário, mantendo todos os controles de 44 × 44 px.
- Filete canônico de 1 px com 12 px acima e 8 px abaixo, em ambos os formatos e temas; cores aprovadas mantidas.
- ManagerSectorCard concentra as divisórias da Lista: 32 px de recuo, alinhadas ao início do texto; primeira divisória oculta; mesmos tons e espessura nominal de 1,5 px dos setores. Removida a divisória de largura inteira do agrupamento.
- Linhas recolhidas com 64 px na escala normal: 56 px no cabeçalho e 4 px em cada extremidade. Texto ampliado pode aumentar naturalmente a altura. Controles permanecem com 44 px. Grade conserva contornos e recuos internos de 8 px.
- Título de 22 px, setores de 18 px na escala normal, Lista antes de Grade, entrada recolhida, expansão, conversas e destinos preservados.

## Verificações concluídas

- Vitest: 4 arquivos, 25 testes aprovados (DashboardHeader, ManagerSummary, ManagerPendingPanel e EncomendaSummary). Após o ajuste de espaço do perfil, DashboardHeader revalidado: 9 testes aprovados. Sem testes novos que apenas reproduzam CSS.
- ESLint dos quatro arquivos de runtime: aprovado. Prettier de runtime e fixture: aprovado.
- Fixture nova .codex/qa/431-mobile.html usa cabeçalho e setores reais com dados ilustrativos, inclusive ações completas do cabeçalho. Cliente de consultas local sem rede/escrita; identidade de exemplo e callbacks sem ações externas. Nenhuma sessão real, pedido, permissão ou credencial alterado.
- Medidas em Lista, dia/noite, 360 px: logo 44 px × aproximadamente 40,02 px, preservando proporção 609/554; intervalo até o perfil 12 px; filete 1 px com 12/8 px; cinco linhas de 64 px; divisórias iniciando nos mesmos 32 px do texto, sem divisória antes do primeiro setor.
- Em 393 px com escala grande, o cabeçalho foi ajustado após detectar o perfil comprimido. Verificação final: largura do conteúdo do perfil igual à disponível, sem transbordamento do cabeçalho e cinco ações de 44 × 44 px nos dois temas.
- Grade com escala grande nos dois temas: filete de 1 px e espaços de 12/8 px; contornos dos cinco setores preservados, recuo interno vertical de 8 px e controles de 44 px. Sem pseudo divisória da Lista na Grade.
- Em 320 px com nome longo e escala grande, dia/noite: sem transbordamento do cabeçalho ou do painel; nome completo preservado no atributo title e reticências visuais existentes. Logo com 44 px, intervalo de 12 px e cinco ações do cabeçalho com 44 × 44 px. Título com 23,76 px; linhas com 64 px, exceto Encomendas com crescimento natural para 68,59 px ao quebrar o texto, mantendo controle de 44 px.
- Expansão pelo chevron da Grade conferida: Delivery ocupa a largura completa de 321 px e apresenta suas cinco etapas. Ao selecionar Lista, volta recolhido; ambos os temas terminam em Lista com todos os setores recolhidos.
- Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa431/: tests.log, header-tests.log, lint.log, prettier.log, lista-final-medidas.json, header-393-grande-final.json, grade-medidas.json, mobile-320-grande.json, expansao.json e capturas. A espessura de 1,5 px dos contornos pode ser reportada como 1 px pelo navegador ao ajustar ao pixel físico; a declaração e o comportamento anterior da Grade foram mantidos.

## Fechamento

- Build TypeScript + Vite: aprovado, mantendo o aviso existente de tamanho do bundle.
- npm run guard:all: aprovado em baseline, contrato, decisões ativas e fontes, copy, escopo, arquivos protegidos, staging, catálogo e primitivas canônicas.
- Preview principal https://padaria.local:5173/ recarregado e acessível. A aba deste chat continua na tela de login; componentes reais do painel conferidos na fixture local de apresentação sem alterar credenciais. Captura final: C:/Users/aiste/AppData/Local/AlvoradaERP/qa431/pedidos-logo-espacamento-dia-noite.png.
- Contrato e baseline capturados antes das alterações funcionais. Auditoria final de escopo comparada com task-start.json: somente arquivos autorizados, nenhum arquivo protegido ou fora do escopo alterado, HEAD e branch preservados e staging vazio. Sem commit ou push.
