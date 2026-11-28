# DEC-CATALOGO-363 — Validação da central de produção

Implementação aprovada nesta conversa em 15/10/2026. Fonte: [DEC-CATALOGO-363-fonte.md](DEC-CATALOGO-363-fonte.md).

## Entrega

- Tela Produção existente com visão Todos os postos e seleção individual dos postos autorizados. Não cria navegação paralela.
- Filtros combináveis de origem (Delivery, Balcão/retirada, Mesas) e situação (Aguardando início, Em preparo). Busca por produto, cliente, celular e número, com normalização de acentos. Ordenação por entrada mais antiga.
- Popover compacto junto à busca, indicador de filtros ativos, limpeza e resumo da seleção. Na visão conjunta os cards identificam posto e espera, inclusive com quatro cards. Preservados ampliação, navegação e bancada.
- Consulta verifica as atribuições reais. Ação continua enviando o posto factual do item ao endpoint autorizado; Todos não existe como posto de execução. Separação/conferência e seus responsáveis permanecem no fluxo já aprovado.
- Mesmo componente em dia/noite; campos, popover, cabeçalho, botões, busca e cards reutilizam os padrões existentes. O placeholder curto preserva a leitura mobile; nome acessível enumera as quatro formas de consulta. Busca compartilhada mantém o texto anterior nos demais acessos.

## Evidências

Arquivos locais em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa363`.

- `source-before.json`, `worktree-before.json` e `before-source`: cópias/hashes anteriores à tarefa; 1542 entradas existentes preservadas, sem staging/commit/push.
- `test-tests.json`: 42 testes focados aprovados, incluindo autorização/revogação, Todos, origens, situação, busca antes do limite, ações, concorrência/idempotência e filtros sem escritas.
- `regression-tests.json`: 84 de 89 testes ampliados aprovados. As cinco falhas estão em testes antigos de `convex/catalog/preparation.test.ts`, fora do escopo: quatro tentam assumir conferência sem designação e uma espera ausência de contato/pagamento no resumo operacional autorizado posteriormente.
- `baseline-tests.json` e `baseline.config.mjs`: as mesmas cinco falhas reproduzidas com sobreposição somente em memória das fontes anteriores à tarefa. Nenhuma fonte alterada pela tarefa foi carregada nesses testes. Não houve edição do teste antigo nem flexibilização das permissões para fazê-lo passar. `validation-summary.json` compara os nomes e causas para identificar regressões novas.
- `visual-proof.json`: 20 cenas isoladas com os componentes reais e dados fictícios, larguras 320, 390 e 1280, dia/noite, filtros abertos/fechados e fonte ampliada; sem erros JavaScript nem rolagem horizontal. `central-390-dia.png`, `filtros-320-noite.png` e demais PNGs documentam o resultado. Sem navegação no ERP real ou operações de pedidos reais.

## Fechamento

- 126 testes aprovados: 42 focados e 84 ampliados; cinco falhas anteriores reproduzidas na linha de base, sem falha nova. O conjunto ampliado não é integralmente verde; as pendências antigas ficam expressamente registradas acima.
- Tipagem frontend e backend, lint dos arquivos de código no escopo, formatação e build passaram. O build mantém os avisos existentes de tamanho de bundle/anotações de dependências.
- `npm run guard:all` passou: contrato, decisões ativas, linha de base, arquivos permitidos/protegidos, staging vazio, fonte de catálogo e primitivos canônicos.
- Consulta ativada exclusivamente no backend local `http://127.0.0.1:3210`, após exportação completa e dry-run sem exclusão de índices. Codegen desativado; schema, arquivos gerados e configurações preservados.
- `activation-proof.json` e `data-preservation-proof.json`: backups `qa334/363-before-data.zip` e `qa334/363-after-data.zip`; 819 registros de negócio idênticos antes/depois, nenhuma tabela alterada ou criada. A cópia temporária de credenciais de ativação foi removida.
- `endpoint-proof.json`: página e quatro módulos do preview retornam HTTP 200. O endpoint aceita Todos/posto específico e os novos filtros, rejeitando a credencial fictícia não autenticada. Verificação somente de leitura, sem login real, impressão, mensagens ou alteração de pedidos.
- `source-audit.json`: alterações restritas aos arquivos permitidos, nenhum arquivo protegido alterado, staging vazio, branch e HEAD preservados. Decisão usada: DEC-CATALOGO-363, mantendo as decisões anteriores registradas no contrato.

Acesso no preview: Produção no rodapé; botão de filtros ao lado de “Buscar na produção”.
