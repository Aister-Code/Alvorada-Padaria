# Validação — DEC-CATALOGO-325

## Escopo final

- Lista de elegíveis comunicada antes do ajuste.
- Em page.tsx, somente duas condições de fornecimento da Ajuda superior foram modificadas: fichas de produto e pizza. A superior é fornecida somente quando não há Ajuda inferior contextual elegível.
- Nenhum título, CTA, seleção, quantidade, preço, imagem, estilo ou regra comercial foi alterado. Nas telas com controle único a Ajuda existente permanece.
- Contrato, fonte DEC-CATALOGO-325 e linha de base registrados. Alterações anteriores preservadas. Staging vazio; sem commit ou push.

## Evidência no preview LAN

Navegador 390 × 844 em http://192.168.1.31:5173/cardapio.

1. Antes: dois botões na escolha inicial dos sabores. Screenshot: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/sabores-antes.png.
2. Depois: somente Abrir ajuda inferior no tipo, tamanho e lista inicial da primeira metade. Screenshots: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/sabores-dia.png e C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/sabores-noite.png.
3. O painel Ajuda abre, permite alternar a aparência e fecha normalmente.
4. Após selecionar Calabresa, a faixa de preço aparece, o controle inferior contextual deixa de ser elegível e existe uma única Ajuda superior funcional. Preservado o comportamento das etapas sem duplicidade.
5. Conferidos no navegador antes da edição: pizza de um sabor, ficha X-Tudo Prime e Sacola com uma única Ajuda. Demais categorias compartilham a ficha de produto; checkout utiliza apenas o cabeçalho e não renderiza Ajuda contextual.
6. Nenhum pedido enviado. Restaurados o modo dia e a viewport original; encerrada somente a aba temporária de QA.

## Verificações

- catalogHelp.test.tsx: 6 testes de regressão passaram. Cobrem dia/noite, salgada/doce, a presença de uma única Ajuda inferior, abertura e fechamento do painel, troca para a Ajuda única após surgir a faixa de preço e preservação da pizza individual. Relatório: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/verified-help-tests.json.
- catalogOpening.test.tsx, page.contract.test.tsx e PizzaBuilder.contract.test.ts: 127 testes existentes passaram após a alteração funcional. Relatório: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/final-tests.json. Naquela execução o teste novo ainda precisava adequar os seletores às fichas sem imagem da fixture; isso foi corrigido apenas no teste e os 6 casos passaram depois.
- TypeScript tsc -b e ESLint dos dois arquivos de código: passaram.
- npm run guard:all foi tentado; npm não está no PATH desta sessão. Executados diretamente com o Node instalado os mesmos 9 scripts do guard:all: linha de base, contrato, IDs, copy, allowed_files, protected_files, staging, fonte do catálogo e primitivos. Todos passaram. Relatório: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa325/guards.json.
- Comparação integral de page.tsx com a cópia anterior confirma que somente as duas condições da Ajuda diferem.
