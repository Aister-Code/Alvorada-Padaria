# DEC-CATALOGO-461 — validação da edição da revisão

Data: 26/10/2026. Decisões usadas: DEC-CATALOGO-461, DEC-CATALOGO-261, DEC-CATALOGO-453, DEC-CATALOGO-454 e DEC-CATALOGO-460.

## Resultado

No PDV, Editar na revisão abre diretamente `OperationalItemEditor` quando há uma linha configurada. A ficha real de `PizzaBuilder`/`ProductSheet` recebe quantidade, opções, retiradas e observação existentes. Linhas antigas sem configuração usam o editor canônico de quantidade e observação. O fechamento da revisão continua separado da ação Editar.

Com várias linhas, `OrderReviewEditor` apresenta a sacola com `Carrinho` e os controles canônicos de quantidade, peso, lápis e remoção, além das fotos aprovadas. Alterações permanecem locais até Salvar alterações. Abrir ou cancelar uma ficha conserva o rascunho anterior da sacola; Manter ou fechar a sacola descarta o conjunto. Peso inválido e retirada de todos os itens bloqueiam salvar.

`previewEdit` resolve uma configuração sem gravar. `saveReviewEdits` verifica autorização, unidade, conjunto/revisões das linhas, situação financeira e envio anterior; resolve configurações e grava o conjunto em uma transação. A resposta devolve a revisão autoritativa, sem confirmar o pedido. O mecanismo existente de retentativa conserva payload e ID após perda de resposta. A inicialização estável da ficha evita limpar o texto quando o estado de salvamento muda.

O único consumidor operacional de `OrderReview` é o PDV; o ajuste atende consumo local, retirada e delivery. Os editores de cupom, mesas e ações de acompanhamento já abriam edição e mantêm seus caminhos existentes.

## Verificações

- 49 testes passaram, zero falhas, em cinco arquivos: `convex/venda/cart.test.ts` (19), `src/pages/venda/cart.test.tsx` (12), `OperationalItemEditor.test.tsx` (8), `OrderReviewQuantity.test.tsx` (8) e `OrderReviewEditor.test.tsx` (2).
- Comando: Vitest com um trabalhador, `--testTimeout=60000 --hookTimeout=60000`. As execuções iniciais paralelas atingiram o limite padrão de cinco segundos durante a carga inicial; a execução final completa passou. O relatório é `qa461/validated-tests.json` na pasta de evidências da conversa.
- Cobertura inclui preview sem escrita, salvamento atômico, rollback, identidade e autoria, conjunto desatualizado, preço inválido, autenticação/unidade, linhas enviadas, pagamento, repetição do mesmo ID, ficha preenchida, cancelamento, múltiplos rascunhos, opções ao reabrir, quantidade/kg e resposta perdida.
- `tsc --noEmit -p tsconfig.app.json`: passou.
- ESLint nos onze arquivos TypeScript alterados: passou.
- `npm run guard:all`: passou, incluindo baseline, decisões, escopo, arquivos protegidos, staging, fonte do catálogo, copy e primitivos visuais.

## Preview e instância local

Preview isolado em `/.codex/qa/461-mobile.html?frame=day`, com telas reais, catálogo da evidência local existente e gravações externas bloqueadas. Conferência real no navegador a 319 × 704, nos temas dia/noite: pizza P, quantidade 02, Sem presunto/Sem orégano e Assada ao ponto abriu preenchida; mudar para M e quantidade 03 retornou à revisão com R$ 150,00. Em duas linhas, a quantidade do hambúrguer permaneceu em rascunho ao mudar a pizza para G, inclusive ao reabrir a ficha; salvar retornou à revisão de R$ 220,00, sem envio. O botão Manter reutiliza o controle contextual canônico para garantir contraste no tema noturno.

Capturas e relatórios ficam em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa461/`.

Os endpoints foram sincronizados exclusivamente com a instância local existente em `http://127.0.0.1:3210`, usando URL explícita e código gerado desativado. Schema validado, nenhum índice removido. Nenhuma migração ou pedido comercial foi executado. Env, arquivos gerados, nuvem e configurações de rede foram preservados.

## Integridade do trabalho

Linha de base anterior preservada em `qa461/before.json` e cópias dos arquivos originais em `qa461/originals/`. A baseline do contrato foi capturada antes das alterações funcionais. Branch e HEAD mantidos; alterações anteriores não foram misturadas. Nenhum arquivo protegido foi alterado após a baseline e o staging permanece vazio. Sem commit ou push.
