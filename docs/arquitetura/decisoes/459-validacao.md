# DEC-CATALOGO-459 — validação

Decisões usadas: DEC-CATALOGO-459, preservando DEC-CATALOGO-456 e DEC-CATALOGO-454.

## Alteração

`OperationalSaleEntry.tsx` condiciona a faixa de quantidade e Adicionar à seleção (`selected`), em vez do texto digitado (`text`). O nome selecionado continua identificado na busca existente. O componente é compartilhado entre PDV e mesas, desktop e mobile, dia e noite.

O teste existente de busca/seleção/inclusão foi atualizado para a regra aprovada. Os demais controles, fichas configuráveis e callbacks de inclusão permanecem os mesmos.

## Verificações de 26/10/2026

- 36 testes aprovados em `OperationalSaleEntry.test.tsx`, `quickStart.test.tsx` e `customerSwitch.test.tsx`: seleção explícita por busca/código, quantidade, inclusão única, limpeza/foco após sucesso, preservação após erro, fichas e troca de cliente. A tentativa inicial no sandbox não executou testes por EPERM no cache temporário; a execução fora do sandbox passou integralmente.
- TypeScript: `tsc --noEmit -p tsconfig.app.json`, aprovado.
- ESLint dos dois arquivos TSX alterados, aprovado.
- `npm run guard:all`, aprovado: baseline, contrato, decisões, escopo, protegidos, staging vazio, fonte do catálogo e primitivos canônicos.
- Preview isolado existente: busca de pizza no PDV em dia/noite e no lançamento da Mesa 12 à noite apresenta os resultados sem quantidade ou Adicionar. Selecionar Misto Quente abre a ficha canônica existente.
- ERP real: navegação até o PDV e busca por pizza confirmam a mesma apresentação. Não foi selecionado ou incluído item, aberto pedido ou executada operação financeira nesse ambiente.

Capturas em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/`: `459-pdv-busca.png`, `459-pdv-busca-noite.png`, `459-mesa-busca-noite.png` e `459-pdv-atualizado.png`. O tamanho observado é o viewport mobile do navegador integrado; não equivale a uma confirmação física no celular.

## Preservação

O repositório já continha alterações anteriores. O contrato da nova tarefa foi declarado e o baseline persistente `.codex/worktree-baseline.json` foi capturado antes da mudança funcional, incluindo hashes, branch, HEAD e staging. Os guards comparam esse estado com os arquivos atuais e permitem apenas os oito arquivos declarados no contrato, sem misturar o diff anterior. A auditoria final registra os arquivos alterados desde essa captura, preservação de branch/HEAD e staging vazio.

Nenhum staging, commit, push, alteração de backend ou mudança de configuração privada foi feito nesta tarefa.
