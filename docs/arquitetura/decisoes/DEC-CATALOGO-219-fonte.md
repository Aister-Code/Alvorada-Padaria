# DEC-CATALOGO-219 — Painel de dados cobre o chevron das categorias

Status: approved_later. Fonte: conversa local de 2026-10-04.

Pedido do usuário: "a tela dos dados esta deixando o chevron do menu aparecer, e isso gera uma poluicao, pois parece que ele pertence a tela do menu" e "a tela aparecer sobrepondo o chevron".

Evidência local: `getHeaderSurfaceLayout` em `src/pages/catalog/page.tsx` centraliza o painel identificado com largura de 18 rem; o formulário anônimo ou em edição já está alinhado à direita. A captura `%TEMP%/alvorada-usuario-editar-linha-dec218.png` mostra o expansor de categorias exposto à direita da saudação. O cabeçalho e seu painel já têm precedência sobre a navegação de categorias.

## Escopo autorizado

Alinhar somente o painel identificado de dados à mesma borda direita já usada no formulário, mantendo largura de 18 rem, margens seguras e posição vertical. Preservar fundo opaco, camadas, saudação, Editar, divisória, X, alvos de toque, formulário, teclado e persistência. Não ocultar nem modificar o chevron; ele volta a ficar visível ao fechar o painel. Não alterar Horários, Promoções, demais avisos ou controles do catálogo.

A pergunta sobre "Editar lanche/pizza/caldo" solicita orientação. Não implementar nova copy de edição nesta decisão. A pizza já usa Editar pizza; ProductSheet usa Editar produto e mantém o nome específico no conteúdo.

Validar sobreposição em celular e desktop, saudação com nome longo, edição e fechamento. Executar contratos relevantes, build e `npm run guard:all`. Linha de base anterior em `%TEMP%/alvorada-dec219-before-contract.json` e página em `%TEMP%/dec219-before-page.tsx`. Sem staging, commit ou push.
