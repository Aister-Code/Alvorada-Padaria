# DEC524 — validação da impressão central

Decisão usada: **DEC-CATALOGO-524**, aprovada na conversa e registrada em `pizza.yaml`. A lista de elegíveis foi publicada antes da implementação e está conferida em `524-elegiveis.md`.

## Resultado

- 24 testes Node aprovados: layout térmico e agente, incluindo perda de confirmação, reinício, lease expirado, serialização, indisponibilidade, autenticação, diário sem dados pessoais e proteção contra repetição.
- 76 testes Vitest aprovados em nove suítes da funcionalidade: backend em memória, componentes, estação, histórico, ação de recibo e feedback compartilhado.
- 367 regressões aprovadas em treze suítes de pedidos, pagamentos, impressão de produção, Mesas, Balcão, Encomendas e acompanhamento do catálogo.
- Após alinhar Imprimir ao menu único em Mesas/Delivery/Encomendas/Financeiro, 74 testes relevantes reexecutados e aprovados em três suítes. Esses testes estão incluídos nas contagens anteriores; não somar como testes únicos.
- TypeScript: zero diagnóstico nos 30 arquivos TS/TSX de implementação e QA da tarefa; 23 diagnósticos de dependências/fixtures anteriores fora do escopo. Não equivale a declarar o build global aprovado.
- ESLint dos arquivos da tarefa aprovado. PowerShell: três scripts válidos e C# embarcado compilado no Windows PowerShell 5.1, sem chamar impressão. A compilação com PowerShell 7 não é o alvo do agente; o instalador usa explicitamente Windows PowerShell.
- `npm run guard:all` aprovado: baseline, decisões, escopo, arquivos protegidos, staging vazio, fonte de catálogo e primitivos visuais. Log completo nas evidências externas.
- Convex: dry-run e atualização apenas no backend local `http://127.0.0.1:3210`, sem codegen, sem apagar índices e sem emitir pedido, pagamento ou documento comercial.

## Conferência visual

Componentes reais, transporte isolado e Convex em memória no preview 524. Conferidos: Balcão mobile 360 px; Mesas mobile 320 px, noite e escala ampliada; Delivery mobile; Encomendas desktop à noite; Empresa e impressão no desktop. O menu de ações fecha antes do seletor e a solicitação retorna à ficha de origem. A estação ausente mantém os trabalhos aguardando.

Emitidos apenas no cenário fictício: pedido de R$ 120,00, recebido parcial R$ 50,00, saldo R$ 70,00; conferência com duas metades e retiradas e recibo do pagamento selecionado. O HTML dos papéis usa o mesmo `thermalLayout` do agente, sem imprimir fisicamente.

Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-impressao-caixa-524`: logs, screenshots, contratos preservados, baseline original, emenda mínima do menu e fontes de QA. Os números da demonstração não foram usados como dados comerciais.

## Limites e instalação

O software está preparado; a homologação de driver, porta, papel, margens e corte exige a Elgin física na empresa. Não há alegação de impressão em papel concluída. “Enviado ao spooler” indica aceitação pelo Windows; resultado incerto exige conferir o papel antes de repetir.

Instalação: `scripts/printing/README.md`. Agente sem dependências npm, Node 24 LTS, tarefa oculta por usuário, chave restrita à estação protegida por DPAPI e ACL. Sem servidor de entrada no caixa ou chave administrativa na estação. Não foi instalado nem pareado neste computador.

Sem staging, commit, push ou modificação dos arquivos protegidos da linha de base anterior.
