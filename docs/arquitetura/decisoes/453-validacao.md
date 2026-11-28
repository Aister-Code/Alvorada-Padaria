# DEC453 — Vínculo de imagens no PDV e nas mesas

Decisão aplicada: DEC-CATALOGO-453, com referências preservadas DEC-CATALOGO-200, DEC-CATALOGO-300, DEC-CATALOGO-446 e DEC-CATALOGO-452.

## Alteração

- `OperationalSaleEntry` aplica `withApprovedCatalogImages` antes de buscar, selecionar e configurar os produtos. É o mesmo resolvedor de imagens utilizado pelo catálogo, `OperationalItemEditor` e `OrderConfiguredItemEditor`; o componente atende ao PDV e às mesas.
- Nenhum novo estilo ou vínculo por nome. A prioridade da foto cadastrada e as fotos específicas de opções permanecem no resolvedor canônico. Nenhuma imagem foi criada/substituída, nenhum produto sem foto recebeu uma imagem de outro produto.
- Preços, configuração, quantidade, validações, histórico, permissões e gravações de produção não foram alterados. O diff funcional do sistema está restrito ao import e à projeção canônica de imagens.
- Preview `/.codex/qa/453-mobile.html?frame=day`: VendaPage e TablesPanel reais com catálogo público congelado (186 produtos, sete categorias e suas configurações) e atendimentos demonstrativos em memória. Alternância PDV/Mesa 12 e Dia/Noite. O adaptador bloqueia gravações externas; não houve alteração de pedidos, clientes ou pagamentos reais.

## Evidências

Diretório externo: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa453-implementation/`.

- `before.json`, `previous-task.yaml` e `previous-baseline.json`: estado anterior preservado antes da nova tarefa. Contrato DEC453 e linha de base oficial registrados antes da correção funcional.
- `tests.log`: 30 testes aprovados em OperationalSaleEntry e catalogProductImages. Os casos novos abrem os configuradores reais de Tradicional, X-Salada e Suco de Acerola nos dois temas, verificam a imagem recebida e ausência de lançamento implícito. Os casos canônicos existentes cobrem fotos cadastradas, exceções sem fotografia e opções copo/jarra.
- `types.log`, `lint.log` e `format.log`: TypeScript e ESLint aprovados; arquivos alterados formatados.
- Navegador: foto da Tradicional carregada no PDV (`complete=true`, largura natural 1254); lançamento demonstrativo a R$ 50,00, edição completa com a mesma foto e salvamento local mantendo R$ 50,00. Nas mesas à noite, a seleção Jarra com água alterna a foto de copo 500 ml para jarra 1 l e mantém os preços da opção oficial.
- Screenshots `pdv-tradicional-dia.png`, `pdv-edicao-dia.png` e `mesa-jarra-noite.png` registram as telas conferidas.
- `catalog-audit.json`, `final-scope.json` e `guard.log` documentam a auditoria final de imagens, o escopo/protegidos/staging e a execução obrigatória de `npm run guard:all`.

As seis ausências de foto aprovadas permanecem: Esfirra - Frango; Assado de carne; Assado de frango; Assado de frango com queijo; Assado de frango com catupiry; Assado de presunto e queijo.
