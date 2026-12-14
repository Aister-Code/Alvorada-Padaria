# DEC-CATALOGO-538 — Validação

Decisão aprovada: DEC-CATALOGO-538. Fonte: proposta de seis pontos seguida da mensagem humana “aplique conforme sugeriu”; screenshot e contrato vinculados em DEC-CATALOGO-538-fonte.md.

## Checklist

- [x] Contorno laranja reforçado por opção do marcador canônico; preenchimento laranja e check branco mantidos.
- [x] Quantidade e nome em negrito; clique da linha seleciona, preparador continua independente.
- [x] Fundo suave do item conferido, compartilhado pelos dois checklists, dia/noite.
- [x] Divisória sob Ver menos com margens da ficha; borda inicial redundante suprimida nas listas equivalentes.
- [x] Ver mais em laranja escuro e Ver menos em oliva, com ícone na mesma cor e área de toque preservada.
- [x] Contagem completa com singular/plural; itens delegados preservam a contagem aplicável; somente a instrução repetitiva de preparo pendente foi retirada.
- [x] Delivery, Balcão, Mesas e Encomendas cobertos pelos componentes compartilhados, mantendo as regras próprias de cada etapa.
- [x] Catálogo público permanece com a opção padrão do marcador; PizzaBuilder e seus contratos protegidos não foram editados.

## Verificações

- 126 casos distintos aprovados: PaperPreparationChecklist, OrderConferenceChecklist e OrderSummaryCard; última revalidação de expansão em quatro variantes aprovada após o ajuste da borda redundante. A primeira execução conjunta terminou incompleta por falta de recursos, contendo apenas as duas suítes de checklist; a suíte da ficha foi executada separadamente e concluída. Todos os relatórios foram preservados.
- Conferência visual com a página real de Delivery e dados em memória: 0 de 1 para 1 de 1, marcação e desmarcação, fundo suave, CTA permanece bloqueado enquanto pendente e fila mantém Em preparo. Nenhum pedido real foi marcado ou avançado nesta tarefa.
- Mobile em 360 px/dia e 320 px/noite com texto ampliado; largura do conteúdo igual à viewport em 320 px, sem transbordamento horizontal; uma única divisória de cabeçalho.
- ESLint dos quatro componentes: lint.log. Guard obrigatório: npm run guard:all, guard-all.log.
- Checagem adicional PizzaBuilder.contract.test.ts: 48 aprovados e 6 divergências antigas de texto. Todas as seis falhas referenciam trechos do PizzaBuilder protegido, cujo hash e o hash do teste são idênticos à baseline; não foram alterados para ampliar o escopo.
- Capturas: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-538/mobile-pendente-dia.png, C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-538/mobile-conferido-dia.png, C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-538/mobile-pendente-noite-320.png, C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-538/mobile-conferido-noite-320.png, C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-538/mobile-recolhido-noite-320.png.

## Preservação

Baseline DEC538 preservada byte a byte. Contrato e baseline DEC537 arquivados na pasta externa de evidências antes do novo contrato. HEAD inalterado; sem staging, commit ou push. Não há alterações no backend ou nos dados reais decorrentes desta tarefa. O preview reutiliza o transporte isolado existente na porta 5245, com uma sessão de demonstração própria; o servidor temporário da porta 5246 foi encerrado.
