# DEC-CATALOGO-480 — ficha retida com dados atuais

Decisões utilizadas: DEC-CATALOGO-480, DEC-CATALOGO-478 e DEC-CATALOGO-479. Escopo e evidência humana em [DEC-CATALOGO-480-fonte.md](DEC-CATALOGO-480-fonte.md). Linha de base anterior à implementação em `.codex/worktree-baseline.json`; alterações antigas não foram incorporadas à tarefa.

## Correção

Os sete consumidores auditados compõem a seleção com `retainedQueueRows`: Balcão/filas de Mesas, preparo presencial, preparo do cardápio, acompanhamento operacional do cardápio, WhatsApp por setor, conferência pela fila e entregas/expedição. A ficha conserva sua chave, expansão, posição e página de origem, recebendo a projeção atual do servidor mesmo depois de deixar a fila. A indisponibilidade explícita remove a cópia antiga; outra página ou setor não duplica a seleção. Os contadores continuam usando exclusivamente as filas nativas.

Balcão reutiliza a projeção e autorização da lista em uma leitura por identificação. Acompanhamento operacional e WhatsApp reutilizam a projeção e autorização do resumo por setor. Produção e conferência reutilizam o detalhe já autorizado, e Entregas passa a consumir o detalhe que já era assinado pelo painel. Os resumos de produção anexados aos detalhes contêm a mesma projeção já disponível na fila autorizada; a receita continua limitada aos itens do setor/estação. Não há ampliação de papéis, unidades ou responsáveis, nem dados adicionais de endereço na receita.

O acompanhamento público conserva seu caminho original. Caixa/Financeiro, conta/comanda de Mesa e lista própria de Encomendas já consultavam os dados atuais e foram preservados. Não houve alteração de schema, mutações comerciais, preços, descontos, pagamento, etapas, histórico, atribuição de entregador, estações ou componentes visuais. O cabeçalho aprovado na DEC479 permanece intacto.

## Validação

Relatórios de testes, verificações estáticas, sincronização local e capturas reais são registrados em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-atual-480` e consolidados em [480-auditoria.json](480-auditoria.json).

As fixtures de regressão foram atualizadas para a consulta adicional do resumo, o protocolo correto por pedido e os controles já aprovados. A receita continua sendo verificada separadamente do resumo leve que a fila já fornecia. A fixture antiga de conferência deixa de solicitar a numeração de cestinhas retirada do fluxo, preservando as verificações de claim, itens e liberação.

Resultado consolidado: 392 casos aprovados em 13 arquivos de teste, incluindo 20 casos da DEC480. A regressão completa foi seguida de reexecução das suítes com fixtures ajustadas e dos últimos nove cenários, todos aprovados; `verified-tests.json` relaciona cada caso ao relatório mais recente. TypeScript (`tsc -p tsconfig.app.json --noEmit --incremental false`), ESLint e Prettier dos arquivos permitidos aprovados.

Conferência com os componentes reais no desktop, 1280 × 900, tema dia: no pedido isolado #000024, a inclusão de Misto Quente (R$ 9,00) na pizza de dois sabores (R$ 60,00) manteve a mesma ficha expandida na consulta original e atualizou imediatamente Total para R$ 69,00, itens para duas linhas e situação para Em produção. Abertos passou de 4 para 3; Em preparo passou de 0 para 1. Sem duplicação e sem transbordamento horizontal. Captura `desktop-corrected.png`; fatos e contadores em `desktop-current.json`. A implementação não altera estilos de dia/noite; a regressão preserva os dois temas.

Prévia de desktop: https://padaria.local:5205/.codex/qa/480-desk.html?theme=day&scale=normal. Dados exclusivamente em memória; nenhuma alteração em pedido real. A captura mostra o estado após salvar; uma nova sessão da prévia começa com os dados iniciais.

As funções foram sincronizadas no backend local existente em 3210, com geração de arquivos desativada. As duas novas leituras foram reconhecidas pelo backend sem leitura de pedidos reais. `.env.local` foi restaurado byte a byte após a sincronização. O endereço habitual https://padaria.local:5173/ e os módulos corrigidos responderam HTTP 200 com certificado validado. Manifesto, worker e segurança preservados.

`npm run guard:all` é executado após esta documentação no estado final; o relatório em `guard-all.log` registra a conferência de baseline, decisões, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos.

Sem staging, commit ou push.
