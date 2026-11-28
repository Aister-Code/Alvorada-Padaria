# DEC-CATALOGO-462 — validação do alinhamento

Data: 26/10/2026. Decisões usadas: DEC-CATALOGO-462, DEC-CATALOGO-461, DEC-CATALOGO-261, DEC-CATALOGO-454 e DEC-CATALOGO-460. O usuário confirmou usar somente as opções já cadastradas.

## Resultado dos cinco ajustes

1. As consultas de produtos públicos e operacionais compartilham `publicProductPresentation`, recebem o preço efetivo calculado pela política comercial existente e os indicadores de personalização/tipo da pizza. X-Bacon apresenta R$ 18,00 nos dois canais, usando o preço estruturado confirmado; o campo antigo 26 permanece intacto no documento comercial.
2. O resultado de busca do PDV oferece o mesmo `PizzaTwoFlavorsEntryCard` e `PizzaBuilder` do catálogo, com preços confirmados, tipos e tamanhos M/G. A montagem usa os produtos existentes e o transporte de sacola existente.
3. `catalogPizzaKind` é derivado da configuração ativa do produto e tem precedência sobre a heurística legada. Californiana é apresentada como doce e pode ser combinada com os demais sabores doces compatíveis.
4. Produtos com grupos ou upgrades ativos abrem a ficha antes de incluir no catálogo. Misto Quente e X-Bacon deixam de pular as retiradas/observação. Produtos vendidos por kg continuam abrindo a ficha para informar peso. Inclusão simples permanece disponível para itens sem escolhas comerciais.
5. Editar uma linha configurada no cupom abre diretamente `OperationalItemEditor`. A retirada usa `CatalogItemRemove` no slot canônico do cabeçalho e a confirmação existente; cancelar a retirada conserva o rascunho da ficha. Linhas antigas sem configuração mantêm o editor compatível. Retentativa e preservação de rascunho permanecem cobertas por testes.

Não foram adicionados ingredientes, bordas, receitas, preços, limites ou grupos comerciais. Os adicionais demonstrativos de desenvolvimento não viraram opções comerciais.

## Testes e verificações

114 testes passaram, zero falhas, em onze arquivos, com Vitest em um trabalhador e limites de teste/hook de 60 segundos:

- alvoradaMigration: 18; products.management: 10; publicProductPresentation: 1.
- price-list/page: 12; venda/cart: 12; catalogPizzaProducts: 6; checkoutBag: 5.
- OperationalItemEditor: 10; OperationalSaleEntry: 31; PizzaBuilder: 5; ProductCardOptions: 4.

Cobrem preço confirmado versus campo antigo/preço pendente, paridade das consultas, personalização, tipo cadastrado, montagem de dois sabores, opções/kg, edição direta, retirada com cancelamento, rascunho, concorrência, resposta perdida e repetição do mesmo ID. Relatório: `qa462/validated-tests.json` na pasta de evidências da conversa.

Tipagem: `tsc --noEmit -p tsconfig.app.json` passou. ESLint nos dezesseis arquivos TypeScript alterados passou. Formatação aplicada. `git diff --check` passou, com avisos habituais de conversão LF/CRLF. `npm run guard:all` passou, incluindo decisões, baseline, escopo, protegidos, staging, catálogo físico, copy e primitivos canônicos.

## Backend local e preservação comercial

Sincronização exclusivamente com `http://127.0.0.1:3210`, instância local já existente, URL explícita, código gerado e telemetria desativados. Schema validado; nenhum índice removido. Nenhuma migração ou pedido comercial executado.

Antes/depois: 186 documentos comerciais consultados por `getById`, zero documentos alterados. Após sincronizar: 186 produtos em cada canal, 94 opções, 38 produtos com personalização ativa, zero divergências entre canais nos campos preço, preço mínimo, opções, personalização, tipo de pizza e unidade. X-Bacon 18 e Californiana doce confirmados na instância local. Relatório: `qa462/backend-verification.json`; documentos antes/depois e log da sincronização preservados na mesma pasta.

Env, schema, arquivos gerados, nuvem e rede preservados. A linha de base anterior, branch e HEAD foram registrados antes das alterações; arquivos protegidos permanecem iguais à baseline, staging vazio, sem commit/push.

## Conferência visual

Preview isolado `/.codex/qa/462-mobile.html`, com telas reais, dados comerciais existentes e gravações externas bloqueadas. Desktop em viewport de aproximadamente 944 × 720 e mobile simulado em iframe de 390 × 844, com dia/noite; não se trata de teste em aparelho físico.

Conferidos: busca “dois sabores”; seleção Doce/Média; Californiana na primeira metade e Dois Amores na segunda; inclusão em cupom demonstrativo a R$ 60,00; Editar no cupom abrindo a ficha completa de duas metades e ação de retirada. No mobile, X-Bacon a R$ 18,00, observação preservada e abertura direta da ficha no tema noturno. No catálogo real, Incluir Misto Quente e Incluir X-Bacon abriram a personalização sem inclusão antecipada; X-Bacon a R$ 18,00 confirmado em tela.

Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa462/`.
