# DEC-CATALOGO-467 — deslocar somente a divisória da Ajuda

Status: approved_later.

Aprovação direta do usuário nesta conversa: “agora sim, implemente esse ajuste em todos os elegíveis, mantendo a quantidade na mesma linha e alterando apenas a divisória para dar mais espaço à Ajuda. mostre o resultado no mobile”.

Fonte visual aprovada: [proposta integral](467-proposta-aprovada.html), originalmente apresentada em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/rodape-ajuda-mesma-linha.html`. A referência complementar enviada foi `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0d708d1e-9e59-4444-8550-c69dbb10e328.png`.

## Ajuste aprovado

- Deslocar apenas a divisória entre a ação principal e a Ajuda: a área compacta da Ajuda passa de 66 para 78 px na leitura Normal, incluindo o divisor de 1 px. A ação principal perde os mesmos 12 px. Quantidade e largura total do conjunto permanecem iguais.
- Preservar a quantidade na mesma faixa da ação e da Ajuda, com as mesmas alturas, fontes, rótulos completos, ícone horizontal, cores, áreas seguras e controles já aprovados em DEC-CATALOGO-466.
- Aplicar no `CatalogFooterHelp` compartilhado com `placement="dockIcon"`, usado pelo catálogo público e pelas fichas operacionais. Os consumidores de inclusão, edição, alteração e troca recebem o mesmo ajuste; não criar variantes locais.
- A largura acompanha `--catalog-text-scale`. Até 340 px de viewport, somente a largura da Ajuda fica limitada a 78 px incluindo o divisor, para não deslocar a quantidade na leitura ampliada. Fontes e altura continuam na escala configurada.
- O controle de checkout com `placement="dock"` já possui área própria de 92 px e permanece igual. Preservar o fallback canônico de DEC-CATALOGO-464/466 para valores extremos que excedem o espaço físico.

A escala de apresentação da proposta serve apenas para enquadrar a prévia no chat; não introduzir transformação, redução de fonte ou mudança de altura no aplicativo. Não alterar dados, preços, limites, cálculos, validações, textos, salvamento, mensagens nem o funcionamento da Ajuda.

Esta decisão refina somente a largura compacta da Ajuda da DEC-CATALOGO-466. As demais regras e fontes ativas dessa decisão continuam válidas.
