# DEC-CATALOGO-469 — retomar o mesmo rascunho

Decisões usadas: DEC-CATALOGO-469, DEC-CATALOGO-468, DEC-CATALOGO-447, DEC-CATALOGO-448 e DEC-CATALOGO-341. [Fonte e limites](DEC-CATALOGO-469-fonte.md).

## Resultado verificado

No Histórico, expandir o pedido vazio e tocar em Adicionar produto abre o picker e as fichas canônicas do catálogo. A inclusão usa venda/configuredItems:add no mesmo pedido, preservando a confirmação posterior, a concorrência e a identidade da retentativa. O editor comercial continua nos pedidos que já possuem itens; comandas conservam seu fluxo próprio.

A consulta autorizada operations/changes:detail identifica canResumeDraft. As ações da seção aguardam essa leitura antes de decidir o editor, inclusive durante o carregamento. Apenas credential e unit são encaminhados às APIs de carrinho; mode permanece exclusivo das APIs que o aceitam.

Encontrado e corrigido nesta conferência: a ação anterior abria OrderChangeEditor, cujo salvamento encaminha novos itens ao preparo. A retomada vazia agora usa a transação do carrinho e não cria alteração comercial nem envio à produção.

## Mobile interativo

Prévia em https://padaria.local:5197/.codex/qa/469-mobile.html, com componentes reais e funções reais executadas em convex-test isolado. Cada carregamento inicia nova sessão em memória; não grava pedidos da loja. A ponte bloqueia mutações comerciais/financeiras, admitindo somente inclusão configurada e marcação de avisos nessa memória.

Em 360 × 800 px foi executado pelo navegador: Histórico → expandir #000025 (Aister, zero itens, Rascunho) → Adicionar produto → Misto Quente → Incluir. O mesmo #000025 apareceu em Abertos com 01 item e R$ 9,00. Contador 3 → 4; Em preparo permaneceu 0. Os eventos anteriores foram preservados e a retentativa não duplicou itens nos testes de gerente e atendente.

Evidências: `qa-retomada-469/01-rascunho.png`, `02-adicionar.png`, `03-abertos-4.png`, no diretório durável desta conversa. O selo Rascunho junto ao número está somente na proposta visual externa `destaque-rascunho.html`, inspecionada a 320 px e com expansão funcional. Não houve alteração visual desse selo em produção.

## Validações

- 87 testes passaram nas três suítes relacionadas, incluindo todos os 10 cenários novos DEC469.
- Uma falha preexistente DEC348 no teste do histórico espera “1 × Pizza”, enquanto a apresentação vigente utiliza “01 un.”. A mesma falha foi reproduzida carregando as fontes anteriores à tarefa por overlay somente de leitura; não foram alterados o componente de histórico nem a expectativa antiga.
- TypeScript da aplicação e ESLint dos arquivos TypeScript alterados passaram.
- Resultado final de npm run guard:all registrado na auditoria.
- Backend local existente em http://127.0.0.1:3210 atualizado com a identificação canResumeDraft; deploy e validação de schema concluídos, sem remoção de índices, geração de código, migração ou gravação de atendimento real.
- Linha de base de 2100 entradas preservada. Sem staging, commit ou push.

Relatórios e servidor isolado: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-retomada-469`. [Auditoria](469-auditoria.json).
