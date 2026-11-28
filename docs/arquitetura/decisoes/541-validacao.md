# Validacao DEC-CATALOGO-541

## Resultado

Taxa oficial preservada no calculo compartilhado e nas edicoes configuradas; devolucao contextual pelo menu; excesso recebido utilizavel em produtos; custos reais de maquineta e ajustes de Caixa/historico/comprovantes integrados. A reducao da taxa abate primeiro o saldo; devolucao exige excesso recebido efetivo. Valores antigos nao cotados nao foram recalculados nem preenchidos retroativamente.

Decisao: DEC-CATALOGO-541, fonte aprovada e ampliacao pontual de configuredItems.ts/.test.ts. Contrato, baseline e fontes anteriores da DEC540 foram arquivados antes de editar. A ampliacao preserva integralmente as entradas e hashes da primeira captura da DEC541.

## Verificacoes

- Cenarios finais: **19 aprovados em 10 arquivos**, 173 testes fora do filtro nao executados nessa rodada. Log `cenarios-finais.log`.
- Incluem taxa unica, desconto somente nos produtos, endereco/cotacao/recotacao, ausencia de backfill, isolamento entre unidades, permissao, confirmacao da devolucao, referencias, versao/nonce, repeticao, taxa real e reversao de custo, dinheiro no Caixa versus custodia do entregador, credito em produtos reais e edicao configurada com entrega.
- Tres expectativas diretamente afetadas foram atualizadas sem retirar verificacoes financeiras: total do PDV inclui R$ 3,00 de entrega; devolucao usa referencia e confirmacao explicita; modal conserva bloqueio durante atualizacao de versao. O ultimo testa tambem ausencia do botao no acesso assistivo durante o modal, liberacao apos a resposta e uma unica mutacao.
- Verificacao de tipos dos **55 arquivos de aplicacao autorizados: zero diagnosticos**. `typecheck-final.log` e `types.json`. Nao equivale a declarar o build inteiro do repositorio aprovado.
- Prettier nos 41 arquivos TS/TSX/CSS alterados e ESLint nos TS/TSX correspondentes: aprovados. `prettier-final.log`, `eslint-final.log`.
- `npm run guard:all`: contrato/DEC, baseline, escopo, arquivos protegidos, staging, copy, catalogo e primitivos canonicos. Resultado final em `guard.log` e `guard-exit-code.txt`.

## Regressao ampla e falhas anteriores

A rodada ampla teve 636 testes: 618 aprovados e 18 falhas (`regressoes.log`). Comparacao usando os arquivos imutaveis anteriores, carregados por um plugin de teste sem reverter o workspace, reproduziu 15 dessas falhas: 14 em `src/pages/operations/finance.test.tsx` e uma em `convex/operations/orderPrints.test.ts`. As outras tres eram expectativas afetadas pela DEC541 e passaram apos os ajustes citados acima. A rodada final direcionada passou integralmente; nao foi declarada aprovacao da suite inteira.

Separadamente, o arquivo backend `convex/operations/finance.test.ts` apresentou duas falhas tanto na base anterior quanto na implementacao: expectativa antiga sobre cidade no resumo e fixture de custodia sem conferencia liberada. Nao foram modificadas para mascarar a divergencia. Os demais cenarios desse arquivo passaram (20).

As falhas anteriores permanecem fora da correcao da DEC541. Logs de comparacao: `baseline-regressoes.log`, configuracao `baseline-vitest.mjs` e snapshots em `before/`.

## Conferencia visual

Todos os cenarios usam Convex em memoria no endereco 127.0.0.1:5251. Nenhuma devolucao, recebimento, pedido real ou impressao fisica foi executado.

- Mobile 360, dia: itens R$ 120,00 + entrega R$ 3,00 = total R$ 123,00; parcial R$ 50,00; saldo R$ 73,00. `mobile-financeiro-dia.png`.
- Mobile 320, noite/texto grande: saldo e Ver mais sem sobreposicao; controles canonicos preservados. `mobile-320-noite-recolhido-final.png`, `mobile-financeiro-noite.png`.
- Desktop dia: mesmos valores, CTA lado a lado e superficies suaves. `desktop-financeiro-dia.png`.
- Menu com icone de entrega e formulario com confirmacao/referencia. `mobile-menu-devolucao.png`, `mobile-devolver-taxa.png`.
- Credito em produtos no fluxo real da demonstracao: R$ 3,00 a devolver; inclusao de Bolo churros R$ 1,00; total R$ 121,00 e R$ 2,00 ainda a devolver. `mobile-credito-utilizado.png`. Os testes confirmam que nao foi criado novo recebimento e que o credito nao pode ser reaproveitado indevidamente.

Diretorio das evidencias: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-541`.

## Revisao automatica e preservacao

Uma proposta inicial de consulta ao botao oculto no teste foi rejeitada pela revisao automatica por risco de enfraquecer a verificacao financeira. A proposta nao foi executada. O DOM foi inspecionado: o botao estava desabilitado e aria-hidden durante a operacao. Essa prova esta em `prova-bloqueio-modal.json/.log`; a adaptacao posterior foi aprovada e acrescentou verificacoes de bloqueio e inacessibilidade. O teste final passou (`bloqueio-final.log` e `cenarios-finais.log`).

Atualizacao local usa apenas deploy de funcoes para o backend existente em 127.0.0.1:3210, com codegen desativado, sem expor credenciais e sem mutacoes de QA na base real. Acesso da rede em `https://padaria.local:5173/`; validacao TLS com a CA local esperada e verificacao dos componentes atuais em `local-shortcut-source.json`. Resultado do deploy em `local-backend-update.json/.log`.

Sem commit, staging ou push. Dados, permissoes e arquivos fora do contrato preservados. Estorno bancario exige sua realizacao no meio original; o ERP registra a confirmacao e a referencia, sem simular essa transferencia.
