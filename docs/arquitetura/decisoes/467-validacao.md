# DEC-CATALOGO-467 — validação da divisória da Ajuda

Decisões usadas: DEC-CATALOGO-467, DEC-CATALOGO-466, DEC-CATALOGO-454, DEC-CATALOGO-341, DEC-CATALOGO-463, DEC-CATALOGO-261 e DEC-CATALOGO-464. Fonte: [aprovação e escopo](DEC-CATALOGO-467-fonte.md), [proposta aprovada](467-proposta-aprovada.html).

## Resultado

Uma única alteração de largura no `CatalogFooterHelp` compartilhado. Na leitura Normal de 360 px, a quantidade mantém 121 × 84 px, a ação principal passa de 136 para 124 × 84 px e a Ajuda passa de 66 para 78 × 84 px incluindo o divisor. Largura total, espaçamento entre grupos, fonte e altura permanecem iguais. A Ajuda passa a ter cerca de 7 px de respiro visual em cada lado do conjunto ícone/texto.

A largura da Ajuda acompanha a escala nativa: 84,24 px na leitura G. Até 340 px de viewport, o limite de 78 px preserva a quantidade na mesma linha e o preço completo, mantendo a fonte de 15,12 px e a altura de 90,72 px em G. O checkout com `placement="dock"` mantém seus 92 px. Não há transformação nem redução tipográfica no aplicativo.

Aplicação por reutilização: catálogo público e camada operacional compartilham o mesmo controle. Inclusão e edição de pizza simples, dois sabores, produto, bebida, peso e solicitação de alteração foram verificadas. Os fluxos de PDV, mesas, encomendas e alterações/trocas que usam essas fichas recebem a alteração compartilhada, sem variantes locais.

## Verificações

- 22 cenários visuais reais aprovados em 320/360 px, temas claro/escuro, leitura Normal/G. Todos mantiveram quantidade/ação/Ajuda na mesma linha, alturas iguais, preço inteiro e ausência de estouro horizontal.
- 21 testes pertinentes passaram: CatalogFooterHelp, CatalogActionBar e OperationalItemEditor. O teste operacional que excedeu 5 s na primeira execução passou na repetição com limite de 20 s.
- ESLint dos dois arquivos de código alterados passou.
- `npm run guard:all` passou: linha de base, decisões, escopo, arquivos protegidos, staging vazio, fonte do catálogo e primitivas visuais.
- Ajuda aberta na ficha real: painel operacional exibido sem salvar nem fechar o item.
- Comparação literal com a linha de base confirmou que a única mudança no componente de produção é a classe de largura compacta e seu limite responsivo.

A execução mais ampla incluiu `page.contract.test.tsx`, que conserva cinco assertions antigas sobre cabeçalhos e markup da ficha. Essas falhas já estavam presentes: o teste e os arquivos consultados são idênticos aos hashes capturados antes do ajuste. Permanecem protegidos e não foram alterados nesta tarefa. [Auditoria detalhada e hashes](467-auditoria.json).

Linha de base: 2087 entradas preexistentes. Sem staging, commit ou push.

Prévia mobile com componentes reais: https://padaria.local:5173/.codex/qa/466-mobile.html?demo=edit-double&width=360&theme=day&scale=normal&qty=2&verify=divisoria467 . Dados locais e callbacks em memória. Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ajuda-divisoria-467`.
