# DEC-CATALOGO-459 — controles após selecionar o produto

## Fonte humana

Conversa de 26/10/2026. O usuário enviou a captura do PDV móvel e propôs:

> creio que a quantidade e o botao adicionar devem ficar aparentes apenas apos a selecao do item, faz sentido?

Foi apresentada a proposta de manter inicialmente a busca e a lista e exibir a identificação do produto, a quantidade e Adicionar ao selecioná-lo. O usuário aprovou explicitamente:

> perfeito, implemente

Evidência local: [459-estado-atual.png](459-estado-atual.png), cópia integral da imagem enviada em `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-b5e7890a-2e2c-4c58-bf03-f5e6e69c8655.png`. A busca por pizza mostra quantidade e Adicionar antes de qualquer seleção.

## Regra aprovada

1. No lançamento operacional, quantidade e Adicionar aparecem somente quando existe produto selecionado. Digitar, pesquisar e obter resultados não bastam para exibi-los.
2. Reutilizar a identificação já existente no campo de busca após a seleção e os controles canônicos atuais. A lista, o estilo e a copy existentes permanecem; não criar outro título ou controle.
3. Aplicar no componente compartilhado `OperationalSaleEntry`, usado no PDV e nas mesas, em desktop e mobile, dia e noite.
4. Preservar o fluxo de fichas configuráveis da DEC456, quantidade da DEC454, preço, seleção explícita, bloqueios e tratamento de erro. A seleção por código/Enter permanece. O sucesso já limpa a seleção e devolve o foco à busca; limpar ou alterar a busca já desfaz a seleção e passa a ocultar os controles.
5. Validar sem gravar pedidos reais. Sem alteração de backend, staging, commit ou push.

## Fontes verificáveis

- `OperationalSaleEntry.tsx`, estado `selected`, funções `choose` e `launch`, callbacks do `CatalogSearchField` e condição de renderização dos controles.
- `src/pages/venda/page.tsx` e `src/pages/presencial/TablesPanel.tsx`, consumidores do mesmo componente.
- `OperationalSaleEntry.test.tsx`, teste existente de busca, seleção, quantidade, inclusão e retorno do foco.
- DEC-CATALOGO-456 e DEC-CATALOGO-454, cujos comportamentos permanecem.

Esta decisão substitui apenas a exibição dos controles no primeiro caractere da busca operacional. Não altera o catálogo público ou o fluxo de inclusão de fichas.
