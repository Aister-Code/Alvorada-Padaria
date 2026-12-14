# Validação — DEC-CATALOGO-544

Escopo aprovado em DEC-CATALOGO-544-fonte.md, incluindo 30/60 dias e taxa mensal pelo prazo. Padrões sem juros. Gerente escolhe taxa, cálculo e conta de receita. Mês de 30 dias e cálculo visíveis antes de confirmar. Nenhum prazo aplicado automaticamente às vendas legadas.

## Verificações

- Fichas, menu, edição e pagamento: 357/357 (frontend-regressions.json). O comando incluiu o padrão do teste do PDV, mas esse arquivo não existe e não é contado como teste executado.
- Crédito, distribuição, integração dos recebíveis e formulário: 27/27 (new-finance-final.json).
- Consentimento, configuração de juros, formulário e Agenda: 15/15 (conditions-ui-agenda.json), com sobreposição de quatro testes do formulário.
- Backend existente: 108/110 (backend-regressions.json). As duas falhas abaixo foram reproduzidas nas cópias imutáveis anteriores à tarefa (baseline-finance.json, 20/22).
- Totais após alterações, revisão e pedido vazio: corrections-totals-verified.json. Execução anterior: 48/49, com timeout de cinco segundos em um cenário de contabilidade; repetição com 20 segundos, mesmas assertions.
- Impressão térmica: 14/14, incluindo juros separados e abatimento monetário sem inventar quantidade.
- Tipagem de 34 arquivos runtime alterados e dependências: zero diagnósticos nos arquivos da tarefa (types.log).
- Lint dos arquivos alterados: lint.log.
- Proteções obrigatórias: npm run guard:all; resultado em guard-final.log.

## Falhas anteriores preservadas

1. finance.test.ts: fila financeira inclui PRIVATE-CITY na projeção operacional, contrariando a expectativa antiga de ausência dessa cidade.
2. finance.test.ts: cenário antigo de troco complementar não atende à conferência atualmente exigida e recebe finance_invalid_state.

Mesmas falhas reproduzidas antes da DEC544 pelo plugin de leitura baseline-vitest.config.mjs, sem trocar arquivos do projeto. Nenhuma assertion removida nem correção fora do escopo.

## Verificação visual e atualização

Preview isolado: http://127.0.0.1:5255/.codex/qa/544-preview.html; componentes nativos e Convex somente em memória.

- Mobile dia, 360 px: valor vazio e R$ 50,00 sugeridos como R$ 37,50 + R$ 12,50 nas contas antigas; saldo separado.
- Mobile noite, 320 px/texto grande: duas parcelas em 30/60 dias; valores e CTA legíveis.
- Desktop: faturamento fictício R$ 30,00; Entregue/Faturado R$ 30,00, Recebido R$ 0,00, A receber R$ 30,00. Entrega faturada indisponível para repetir.
- https://padaria.local:5173/?v=544: HTTPS 200 e tela de entrada verificada no navegador, sem login ou alteração real.
- Backend local http://127.0.0.1:3210 atualizado sem codegen, migração de recebimentos, staging, commit ou push.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-recebiveis-544/, incluindo mobile-distribuicao.png, mobile-30-60-noite.png e desk-faturamento.png. Contratos e capturas originais preservados.

## Limites intencionais

- Identidade financeira exige cadastro real vinculado; semelhança de nome/telefone não atribui dívida.
- Sem prazo concedido/faturamento contratual não se marca atraso.
- Sem conta de receita e cálculo selecionados não se ativa juros.
- Revisão preserva taxa, datas e abatimentos. Casos contabilizados/faturados ou com abatimentos incompatíveis exigem correção financeira autorizada antes de nova condição; recebimento incoerente fica bloqueado.
- Registro de faturamento usa referência informada, sem emissão fiscal nem recebimento presumido.
- Nenhum pagamento, cobrança, contrato ou tarefa real foi criado nos testes. QA somente em banco simulado.

## Fechamento

Totais/correções: 49/49. Lint, tipagem e npm run guard:all aprovados. Backend local atualizado novamente após os últimos ajustes. Capturas originais e arquivos protegidos preservados; staging vazio.
