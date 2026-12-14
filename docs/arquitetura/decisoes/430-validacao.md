# DEC-CATALOGO-430 — Validação

Data: 22/10/2026. Decisão implementada: DEC-CATALOGO-430. Preservadas DEC-CATALOGO-429 e DEC-CATALOGO-428.

## Alteração e preservação

ManagerSummary reutiliza Separator, com classe canônica catalogPageDividerClassName. A antiga classe space-y-3 foi removida somente do agrupamento externo, para não somar margens ao filete. O separador global e as divisórias internas dos setores não foram alterados.

O diff funcional comparado com os arquivos anteriores à tarefa contém apenas os imports, o separador e a classe visual. Título de 22 px, escala de leitura, cor herdada, ordem Lista/Grade, entrada recolhida, conversas e comportamento dos setores permanecem iguais.

## Verificações concluídas

- Testes existentes: 2 arquivos, 21 testes aprovados. Nenhum teste que apenas reproduza classes CSS foi criado.
- ESLint e Prettier dos dois arquivos de runtime alterados: aprovados.
- Navegador com componentes reais na fixture protegida .codex/qa/429-mobile.html, sem alterar a fixture nem usar sessão ou escrita de dados: medidos 1 px de altura, 12 px acima e 16 px abaixo em Lista e Grade, em ambos os temas. Filete, cabeçalho e conjunto de setores com a mesma largura.
- Cores medidas: dia rgb(222,222,217), equivalente a #deded9; noite rgb(48,55,51), equivalente a #303733. Título medido com 22 px na escala normal; ordem Lista antes de Grade preservada.
- Mobile de 320 px em Lista, escala grande, dia/noite: filete permanece com 1 px e espaços de 12/16 px; título com 23,76 px, seguindo a escala; cabeçalho sem transbordamento horizontal. Comparação final de 360 px retorna à Lista com setores recolhidos.
- Evidências externas: C:/Users/aiste/AppData/Local/AlvoradaERP/qa430/, com lista-medidas.json, grade-medidas.json, tests.log, lint.log, prettier.log e capturas.

## Fechamento

- Build TypeScript + Vite: aprovado, com o aviso existente de tamanho do bundle.
- npm run guard:all: aprovado em baseline, contrato, decisões ativas e fontes, copy, escopo, arquivos protegidos, staging, catálogo e primitivas canônicas.
- Preview principal https://padaria.local:5173/ recarregado e acessível. A aba deste chat continua na tela de login; a validação do painel usa componentes reais na fixture local protegida, sem alterar credenciais ou dados.
- Contrato e baseline registrados antes das alterações funcionais. Auditoria final comparada com task-start.json: somente arquivos autorizados, nenhum arquivo protegido ou fora do escopo alterado, HEAD e branch preservados e staging vazio. Sem commit ou push.
