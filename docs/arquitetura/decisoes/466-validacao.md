# DEC-CATALOGO-466 — validação

Decisões usadas: DEC-CATALOGO-466, DEC-CATALOGO-454, DEC-CATALOGO-341, DEC-CATALOGO-463, DEC-CATALOGO-261, DEC-CATALOGO-464. Fonte: [aprovação](DEC-CATALOGO-466-fonte.md), [print](466-referencia.jpg) e [proposta integral aprovada](466-proposta-aprovada.html).

## Resultado

A edição real de Misto Quente em 360 px e leitura Normal reproduz as proporções aprovadas: quantidade 121 × 84 px, ação principal 136 × 84 px e Ajuda de 66 × 84 px incluindo o divisor. O espaço entre os grupos é de 11 px e os respiros laterais são de 13 px. Topo e base coincidem. A quantidade mantém sua largura compacta; Salvar usa o espaço restante. O rodapé das ações finais da pizza usa a mesma superfície da ficha de produto, sem a faixa verde.

Salvar alterações aparece completo em duas linhas. Ajuda mantém o ícone ao lado do texto, com foco e callback independentes. Foram preservadas as regras de preço, quantidade, peso e salvamento.

## Letras, números e escala

A tipografia real foi conferida no navegador: Poppins, pesos 700 para quantidade/Ajuda e 800 para rótulo/preço. A Ajuda tem botão de 65 px mais divisor de 1 px, totalizando os 66 px da referência.

| Elemento | Normal | Leitura G (1,08) |
| --- | --- | --- |
| Quantidade | 22 px | 23,76 px |
| Rótulo da ação | 14 px | 15,12 px |
| Valor | 20 px | 21,6 px |
| Texto da Ajuda | 14 px | 15,12 px |
| Ícone da Ajuda | 16 px | 17,28 px |
| Altura dos controles | 84 px | 90,72 px |
| Ajuda com divisor | 66 px | 71,28 px |

A unidade kg também acompanha a escala: 14 px na base e 15,12 px em G. O tamanho monetário usa a variável canônica da tela. Em até 340 px, os respiros compartilhados são compactados para manter os textos e os controles na mesma faixa sem reduzir a fonte. A geometria de quantidade em listas/adicionais continua própria desse contexto. Checkout sem quantidade mantém altura de 52 px; o exemplo sem quantidade foi conferido separadamente.

## Elegíveis e verificação

Os cinco componentes compartilhados atendem catálogo, PDV, mesas, encomendas e edições/solicitações de alteração ou troca. Foram conferidos pizza simples e dois sabores, produto, bebida, peso, inclusão, edição e solicitação, em 320/360/390 px e tela ampla, temas claro/escuro e leitura Normal/G.

20 cenários visuais passaram. Os cenários regulares mantiveram os controles na mesma faixa e altura, moeda em uma linha, Ajuda horizontal independente e conteúdo dentro da tela. Dois cenários extremos (R$ 1250,00 em 320 px/G e quantidade 1000 com R$ 9000,00) usam o fallback compartilhado em duas faixas para preservar moeda e acessibilidade. O caso de área útil reduzida usa viewport 360 × 440 px, observação digitada e quantidade alterada; não equivale a um teste físico de teclado Android.

- 01-edit-product-360-normal: 360 × 740 px; R$ 9,00; mesma faixa e altura.
- 02-edit-product-320-large-night: 320 × 740 px; R$ 18,00; mesma faixa e altura.
- 03-double-320-large-day: 320 × 740 px; R$ 50,00; mesma faixa e altura.
- 04-single-320-large-night: 320 × 740 px; R$ 50,00; mesma faixa e altura.
- 05-product-320-normal-day: 320 × 740 px; R$ 18,00; mesma faixa e altura.
- 06-drink-320-large-day: 320 × 740 px; R$ 12,00; mesma faixa e altura.
- 07-weight-320-large-night: 320 × 740 px; R$ 0,25; mesma faixa e altura.
- 08-edit-single-360-normal: 360 × 740 px; R$ 100,00; mesma faixa e altura.
- 09-edit-double-390-large-night: 390 × 740 px; R$ 100,00; mesma faixa e altura.
- 10-edit-double-320-large-night: 320 × 740 px; R$ 100,00; mesma faixa e altura.
- 11-request-double-320-large-night: 320 × 740 px; R$ 1250,00; fallback extremo com alturas iguais.
- 12-request-product-390-large-day: 390 × 740 px; R$ 18,00; mesma faixa e altura.
- 13-request-single-320-large-night: 320 × 740 px; R$ 100,00; mesma faixa e altura.
- 14-edit-product-360-large: 360 × 740 px; R$ 18,00; mesma faixa e altura.
- 15-checkout-without-quantity: 320 × 740 px; sem quantidade/preço; barra própria sem quantidade.
- 16-desktop-normal: 1280 × 900 px; R$ 9,00; mesma faixa e altura.
- 17-extreme-product-quantity: 320 × 740 px; R$ 9000,00; fallback extremo com alturas iguais.
- 18-before-keyboard: 360 × 740 px; R$ 18,00; mesma faixa e altura.
- 19-keyboard-reduced: 360 × 440 px; R$ 27,00; mesma faixa e altura.
- 20-edit-product-reference-final: 360 × 840 px; R$ 9,00; mesma faixa e altura.

## Validações automatizadas e escopo

- 93 testes aprovados em 10 arquivos, sem falhas no resultado final por arquivo. Duas expectativas antigas que exigiam Salvar abreviado foram substituídas por Salvar alterações completo; preço, coluna, Ajuda independente e ausência de salvamento involuntário continuam verificados.
- TypeScript e ESLint aprovados, sem erros ou avisos nos arquivos alterados.
- npm run guard:all aprovado após a última alteração de código: contrato, decisões ativas, escopo, arquivos protegidos, staging vazio, fonte física do catálogo e primitivas canônicas.
- Linha de base com 2080 entradas preexistentes preservada. A inclusão do teste OperationalItemEditor no contrato verificou seu hash original e preservou as entradas e a data da captura; detalhes em 466-auditoria.json.

[Auditoria detalhada](466-auditoria.json). Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa466.

## Mobile

[Prévia com componentes reais](http://127.0.0.1:5196/.codex/qa/466-mobile.html?frame=day&demo=edit-product&notice=1&scale=normal&qty=1). Captura final: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa466/resultado-mobile.png. Dados de catálogo já registrados, callbacks em memória e nenhuma gravação de pedido real. Sem staging, commit ou push.
