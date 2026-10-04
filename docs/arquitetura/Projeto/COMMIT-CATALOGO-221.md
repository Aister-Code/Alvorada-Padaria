# Pacote revisável do catálogo — DEC-CATALOGO-221 a DEC-CATALOGO-224

Estado: instalação limpa e seleção documental validadas; staging e um commit local dos 198 arquivos autorizados explicitamente pelo usuário. Nenhum push autorizado. As seções 221/222/223 abaixo conservam o histórico de preparação; a autorização e o procedimento de registro estão na seção 224.

## Registro local autorizado — DEC-CATALOGO-224

O usuário respondeu "autorizo" à pergunta "Autoriza o staging e o commit local desse pacote?", apresentada junto ao manifesto COMMIT-CATALOGO-223.json. A seleção original possui exatamente 198 arquivos e SHA-256 5661abc633295610a539178cef88f9d8fe614c2c3b21268e05c43707e9f72ceb. O parent aprovado é 665d8a9d33ef26e5e46f2a978ddd6d91d3388ef5, na branch feature/m005-caixa. O título permanece feat(catalog): consolida catálogo e configurações aprovadas.

O snapshot %TEMP%/alvorada-commit224-state.json registra 1.185 hashes, cópias das 680 pendências e o manifesto integral anterior. Os 198 caminhos da seleção permanecem idênticos. Somente cinco arquivos de governança são atualizados para registrar esta autorização: contrato, registro de decisões, fonte 223/224, este relatório e manifesto. Os 133 arquivos de execução/configuração do pacote conservam os bytes aprovados e validados na instalação limpa; não há alterações funcionais nesta etapa.

O contrato lista explicitamente os 198 arquivos selecionados e a baseline ignorada. Os outros 987 arquivos presentes no snapshot ficam protegidos. Antes do staging são executados guard:all, git diff --check e comparação integral de hashes. O index é conferido por caminho e blob antes do commit, sem incluir as 482 exclusões locais.

A primeira conferência do index confirmou os 198 caminhos e blobs, mas git diff --cached --check apontou sete linhas em branco extras no final dos documentos DEC-CATALOGO-200, 201, 204, 205, 206, 207 e 208-fonte.md. Os bytes desses documentos já estavam presentes no manifesto aprovado e permanecem idênticos ao snapshot. São avisos de formatação documental, sem alteração no sistema. Para conservar a seleção aprovada, essas linhas não são removidas. O resultado do check em staging é registrado com os sete avisos, sem declará-lo aprovado e sem desativar verificações; qualquer outro apontamento interrompe o registro. O staging temporário foi esvaziado somente para atualizar esta evidência, executar os guards e selecionar novamente a mesma lista explícita.

Depois do commit, a prova externa %TEMP%/alvorada-commit224-proof.json registra o identificador, parent, branch, os 198 caminhos/blobs, o hash final do manifesto e a preservação de todas as exclusões e bytes de execução. Após essa comparação, a baseline é capturada para o novo HEAD, preservando a cópia pré-commit indicada no snapshot; guard:all é executado novamente com index vazio. Os guards não são alterados. O identificador final fica na prova externa e na resposta ao usuário, pois inseri-lo neste documento criaria uma autorreferência.

As 482 pendências excluídas permanecem no disco: 478 screenshots, dois arquivos de pnpm, a imagem anterior do Bauru e o wordmark horizontal sem import ativo. Não há push nem mudanças no preview, nas dependências locais ou no backend em execução.

## Instalação limpa e pacote completo — DEC-CATALOGO-223

A autorização "pode realizar", após o fechamento da etapa 222, permitiu validar a instalação limpa e liberar os três arquivos necessários. A cópia foi formada pelo HEAD 665d8a9d33ef26e5e46f2a978ddd6d91d3388ef5 mais os 198 arquivos explicitamente selecionados, em C:/Users/aiste/AppData/Local/Temp/alvorada-clean-install223-1791114929164/project. Não foram copiados node_modules, builds anteriores, Git interno ou arquivos de ambiente com credenciais. O checkout e suas dependências existentes continuam preservados.

| Verificação | Resultado atual |
| --- | --- |
| Instalação limpa | npm ci aprovado; 441 pacotes instalados e versões conferidas contra o lock. Node v24.19.0 / npm 10.9.4. |
| Manifests | package.json e package-lock.json da cópia permanecem idênticos à referência original. |
| Lint isolado | npm run lint -- --max-warnings 0 aprovado: zero erros e avisos. |
| Testes isolados | 387 testes / 18 arquivos aprovados com Vitest 4.1.10. |
| Build isolado | TypeScript e Vite 7.3.6 aprovados. Permanece o aviso de bundle acima de 1 MB. |
| Guards isolados | Decisões, copy, fonte do catálogo e componentes canônicos aprovados. A cópia não possui Git interno; os guards de baseline/escopo/staging são executados no checkout principal. |
| Checkout principal | guard:all e git diff --check aprovados; staging vazio, HEAD e branch iguais à referência. |
| Preservação | Nenhuma mudança de código, schema, preços, imagens, RDS, manifests, locks ou dependências do checkout principal nesta etapa. Os 133 arquivos selecionados de execução/configuração conferem byte a byte com a cópia validada. |
| Preview existente | http://127.0.0.1:5173/cardapio continua respondendo HTTP 200. |

| Dependência | Instalação atual preservada | Instalação limpa pelo lock |
| --- | --- | --- |
| React / React DOM | 19.3.0 | 19.2.7 |
| Vitest | 4.1.11 | 4.1.10 |
| ESLint | 9.39.5 | 9.39.4 |
| TypeScript | 5.9.3 | 5.9.3 |
| Vite | 7.3.6 | 7.3.6 |

A divergência anterior de versões não exige atualizar o lock ou reinstalar o ambiente principal: a instalação limpa reproduziu as versões travadas e passou nas verificações. Os hashes dos manifests e dos seis pacotes principais do ambiente existente permaneceram iguais. Os bundles da cópia são produtos dessa instalação e não foram usados para substituir a prévia existente.

Os três arquivos anteriormente protegidos foram liberados somente para a seleção do conteúdo já aprovado, sem edição:

- src/assets/branding/alvorada-signature-horizontal-v2-dark.png.
- src/assets/branding/alvorada-wordmark-v2-dark.png.
- docs/arquitetura/RDS-RondonIA-Design-System.md.

O manifesto COMMIT-CATALOGO-223.json apresenta os caminhos, hashes e origem das evidências. A seleção totaliza 198 arquivos: 60 de código/dados, nove de configuração/governança, 42 documentos, 65 imagens e 22 screenshots explicitamente referenciados. Permanecem no disco e fora do pacote: 478 screenshots adicionais, dois arquivos locais de pnpm, a imagem anterior do Bauru e o wordmark horizontal sem import ativo. Nenhum arquivo foi apagado ou incluído automaticamente por diretório; todas as pendências locais foram classificadas.

O próprio manifesto usa hash nulo em sua entrada autorreferente; seu hash integral é registrado na prova externa. Os hashes dos demais arquivos descrevem o conteúdo final do pacote. O relatório e o manifesto foram sincronizados na cópia após o fechamento documental, preservando os arquivos de execução já testados.

Título proposto: feat(catalog): consolida catálogo e configurações aprovadas. A mensagem e a lista exata estão no manifesto. Esta decisão aprova preparação e seleção documental; a regra de AGENTS.md para staging/commit continua exigindo autorização explícita da ação. Antes de registrar o commit, o contrato deve declarar a seleção aprovada e a conferência dos hashes deve ser repetida.

Logs/provas: %TEMP%/alvorada-release223-{npm-ci,clean-lint,clean-tests,clean-build,workspace-guards}.log; %TEMP%/alvorada-release223-{clean-versions,live-dependencies-before,proof}.json. A referência integral anterior está em %TEMP%/alvorada-release223-state.json. A cópia isolada permanece disponível para revisão local. Não houve publicação, pedido, pagamento, contato salvo ou alteração do backend em execução.

## Correção manual do lint — DEC-CATALOGO-222

Os 42 erros e dez avisos documentados na etapa 221 foram resolvidos por blocos, sem autofix global e sem desligar regras. A tabela de diagnósticos abaixo permanece como registro anterior; o resultado atual é zero erros e zero avisos em `npm run lint -- --max-warnings 0`.

1. Referência inicial e contrato registrados antes das alterações, com cópias e hashes de 1.179 arquivos em %TEMP%/alvorada-lint222-state.json. As mudanças acumuladas anteriores não foram misturadas nem staged.
2. Imports, tipos, valores puros e helpers internos sem chamador removidos. Leituras de estado sem uso foram omitidas mantendo Hooks/setters. A propriedade pública onSendCatalog e as opções públicas dos helpers de pizza continuam aceitas. O teste de highlights continua excluindo somente _id e _creationTime dos campos copiados.
3. JSX permanentemente desativado substituído por `{false}`, mantendo o filho React e os controles ativos de alerta. Três padrões de indentação dos guards passaram a usar quantificadores equivalentes; os parsers anterior e atual retornaram os mesmos 254 registros de decisão e contrato.
4. buttonVariants, buttonGroupVariants, ROLE_OPTIONS e roleLabel movidos para módulos próprios; todos os consumidores locais foram atualizados. A comparação de AST confirmou valores e classes idênticos.
5. Dependências dos Hooks explicitadas. Callbacks de saída/cadastro/busca/configuração e arrays derivados de demonstração foram estabilizados; handlers da busca foram declarados antes dos efeitos que os utilizam. A comparação de AST confirmou preservação da quantidade e ordem dos 287 Hooks existentes de estado, refs e efeito nos seis arquivos envolvidos. Novo teste verifica Escape com rascunho alterado e após voltar aos dados originais, sem gravar contato real.
6. Suíte completa aprovada: 387 testes em 18 arquivos. TypeScript e Vite aprovados. Guards e diff conferidos; lint aprovado com máximo de zero avisos. Formatação final dos três memos do WhatsApp conserva o JavaScript emitido normalizado.

Três contratos de código-fonte descreviam helpers antigos ou incluíam um marcador não montado. A cobertura agora verifica HalfAdjustmentStep/IngredientRemovalChecklist e CompactSettingRow ativos; as duas contagens do SelectionSquare continuam exatas, com 12 usos ativos em lugar de 13 incluindo o helper morto. A primeira suíte completa encontrou a contagem duplicada em pizzaBuilderUtils.test.ts; o escopo foi ampliado antes desse ajuste, após guard:all e prova integral aprovados. A referência anterior do guard foi preservada em %TEMP%/alvorada-lint222-baseline-initial.json. A comparação final continua utilizando os hashes anteriores a toda a etapa 222.

Logs/provas: %TEMP%/alvorada-lint222-{tests-final,build,lint,guards}.log, %TEMP%/alvorada-lint222-proof.json, %TEMP%/alvorada-lint222-parser-proof.mjs e %TEMP%/alvorada-lint222-format-proof.mjs. Nenhum arquivo protegido foi alterado durante esta tarefa; HEAD/branch continuam iguais e staging vazio. O guard obrigatório foi conferido antes e após o ajuste do contrato; a execução final sucede este fechamento documental.

Prévias conferidas em 390×844 e 1280×900: cadastro e saída por Escape, busca global e retorno à categoria Pizzas, montagem Calabresa com retiradas e confirmação de saída, ficha X-Tudo Prime, composição original na sacola e título Editar lanche. Imagens de conferência: C:/Users/aiste/AppData/Local/Temp/alvorada-lint222-mobile.png e C:/Users/aiste/AppData/Local/Temp/alvorada-lint222-desktop.png. O item e a montagem temporários foram encerrados; nenhum contato, pedido ou pagamento foi gravado/enviado, nem preferência persistente alterada.

O build mantém os avisos anteriores de tamanho de bundle e comentários de dependência interpretados pelo Rollup. A divergência anterior entre dependências instaladas e lock, descrita adiante, permanece: nenhuma instalação ou atualização foi feita. Para preparar um commit reproduzível, ainda falta validar uma instalação limpa isolada e autorizar a seleção das três dependências protegidas necessárias (duas imagens e RDS), com contrato próprio. Esta tarefa não realizou staging, commit ou push.

## Referência inicial

- Branch: feature/m005-caixa; HEAD: 665d8a9d33ef26e5e46f2a978ddd6d91d3388ef5.
- 655 arquivos pendentes; cópias e hashes iniciais de 1.176 arquivos em %TEMP%/alvorada-cleanup221-state.json.
- 386 testes/18 arquivos e guards aprovados antes da limpeza; último build aprovado.
- Staging vazio. As mudanças anteriores pertencem ao conjunto acumulado e não foram produzidas por esta limpeza.

## Seleção documental do conjunto anterior

| Grupo | Arquivos | Tratamento |
| --- | ---: | --- |
| Candidatos do catálogo | 148 | Revisar em contrato próprio do commit; incluem código, dados, testes, documentação e imagens ativas. |
| Protegidos no contrato anterior | 4 | Preservados, sem staging. Dois são dependências de imagem ativas; exigem autorização própria para registro. |
| Screenshots | 500 | Permanecem no disco. Avaliar evidências documentais necessárias antes da seleção final. |
| Arquivos locais de pnpm | 2 | Permanecem no disco, fora do pacote baseado em npm. |
| Imagem substituída do Bauru | 1 | bauru-v1.jpg permanece no disco; o catálogo usa bauru-v2.jpg. |

Os novos arquivos desta limpeza são a configuração de lint, esta lista, a fonte da DEC-CATALOGO-221 e o contrato/registro atualizados.

## Dependências e arquivos protegidos

- npm e package-lock.json são a referência documentada por README.md e pelo HEAD existente. Nenhuma instalação, atualização ou regeneração de lockfile foi executada.
- package.json, package-lock.json, pnpm-lock.yaml e pnpm-workspace.yaml devem manter exatamente os bytes iniciais nesta limpeza.
- src/pages/catalog/page.tsx importa alvorada-signature-horizontal-v2-dark.png e alvorada-wordmark-v2-dark.png. Ambos estão locais e não versionados. Um commit do catálogo sem esses arquivos deixa o checkout incompleto.
- src/assets/branding/** e docs/arquitetura/RDS-RondonIA-Design-System.md eram protegidos no contrato anterior. A seleção do pacote não suspende essa proteção.
- A alteração preexistente de RDS também é uma dependência documental necessária: page.contract.test.tsx verifica a seção Primitivas Canônicas de Popovers e as regras de OptionPill, ActionRow e CanonicalChevron presentes nesse diff. Registrar os contratos sem esse documento deixa a suíte incompleta em checkout limpo. São três dependências protegidas necessárias: duas imagens e o documento RDS; a quarta imagem protegida não está atualmente importada pelo catálogo.
- O contrato de limpeza adiciona proteções a imagens, schema, dados e manifests para impedir mudanças durante a revisão. Um futuro contrato de commit deverá identificar explicitamente quais alterações preexistentes podem ser registradas.
- Screenshots podem ser fontes de decisões e documentação. Esta lista não declara dispensáveis todas as 500 imagens nem as apaga.

## Validações anteriores — DEC-CATALOGO-221

| Verificação | Resultado |
| --- | --- |
| Suíte completa | 386 testes / 18 arquivos aprovados. |
| Build | TypeScript + Vite aprovados. JS index-o6EBQl5n.js e CSS index-6Hpnma-3.css mantiveram os hashes do build anterior à limpeza. |
| Formatação | 12 arquivos autorizados + eslint.config.mjs aprovados pelo Prettier. |
| Guards | guard:all aprovado; staging vazio. |
| Diff | git diff --check aprovado. |
| Equivalência | JavaScript emitido equivalente nos 11 arquivos apenas formatados. Três comparações literais no contrato foram adaptadas exatamente para espaços/quebras/parênteses de formatação. Os 69 contratos passaram. |
| Preservação | 1162 dos 1.176 arquivos iniciais mantêm exatamente os bytes. As alterações são os 12 arquivos autorizados e dois arquivos de governança; os arquivos novos são apenas ferramentas/documentação. Nenhuma mudança inesperada. |
| Lint | Executa corretamente: 42 erros e 10 avisos. A avaliação das cópias anteriores encontrou os mesmos 52 diagnósticos, sem novos apontamentos. Ainda não aprovado. |
| Prévias | Desktop 1280×900 e mobile 390×844: cadastro, horários, ficha, sacola, edição, pizza e Ajuda conferidos. Nenhum contato salvo, pedido enviado ou preferência persistente alterada. Item e montagem temporários encerrados; viewport restaurado. |

Logs e provas locais: %TEMP%/alvorada-cleanup221-{tests-final,build,guards}.log, %TEMP%/alvorada-cleanup221-lint{,-baseline}.json e %TEMP%/alvorada-cleanup221-proof.json.

O primeiro teste após formatação revelou comparações literais sensíveis a quebra de linha; três asserções agora verificam os mesmos tokens com tolerância à formatação. Dois testes de migração atingiram o timeout durante a execução concorrente de ferramentas. A execução completa final, com os mesmos timeouts e sem alterações nesses testes, passou: 386/386.

## Apontamentos anteriores de lint — resolvidos na DEC-CATALOGO-222

- `@typescript-eslint/no-unused-vars`: 35.
- `no-regex-spaces`: 3.
- `react-refresh/only-export-components`: 3.
- `react-hooks/exhaustive-deps`: 10.
- `no-constant-binary-expression`: 1.

Os 35 apontamentos de símbolos sem uso exigem revisão antes de remover declarações ou inicializadores. As três expressões regulares dos guards têm estilo de espaços; os três apontamentos de Fast Refresh envolvem fronteiras de módulos. A expressão constante em TodayAgendaCard e os dez avisos de dependências de Hooks exigem avaliação própria. Nada disso foi corrigido ou silenciado nesta tarefa.

| Arquivo/linha atual | Nível | Regra | Diagnóstico |
| --- | --- | --- | --- |
| `convex/auth/operators.ts:2` | Erro | `@typescript-eslint/no-unused-vars` | 'query' is defined but never used. |
| `convex/catalog/alvoradaMigration.ts:3` | Erro | `@typescript-eslint/no-unused-vars` | 'Doc' is defined but never used. |
| `convex/catalog/alvoradaMigration.ts:6` | Erro | `@typescript-eslint/no-unused-vars` | 'ALVORADA_DOCUMENT_VERSION' is defined but never used. |
| `convex/catalog/customizations.ts:14` | Erro | `@typescript-eslint/no-unused-vars` | 'findByDocumentKey' is defined but never used. |
| `convex/catalog/highlights.test.ts:357` | Erro | `@typescript-eslint/no-unused-vars` | '_id' is assigned a value but never used. |
| `convex/catalog/highlights.test.ts:357` | Erro | `@typescript-eslint/no-unused-vars` | '_creationTime' is assigned a value but never used. |
| `convex/ojc/whatsapp.ts:13` | Erro | `@typescript-eslint/no-unused-vars` | 'MensagemTipo' is defined but never used. |
| `scripts/guards/lib.mjs:83` | Erro | `no-regex-spaces` | Spaces are hard to count. Use {2}. |
| `scripts/guards/lib.mjs:93` | Erro | `no-regex-spaces` | Spaces are hard to count. Use {4}. |
| `scripts/guards/lib.mjs:108` | Erro | `no-regex-spaces` | Spaces are hard to count. Use {6}. |
| `src/components/ui/button-group.tsx:70` | Erro | `react-refresh/only-export-components` | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components. |
| `src/components/ui/button.tsx:56` | Erro | `react-refresh/only-export-components` | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components. |
| `src/pages/admin/_components/AdminDashboard.tsx:5` | Erro | `@typescript-eslint/no-unused-vars` | 'LayoutGrid' is defined but never used. |
| `src/pages/admin/_components/PinResetsTab.tsx:9` | Erro | `@typescript-eslint/no-unused-vars` | 'cn' is defined but never used. |
| `src/pages/admin/page.tsx:1` | Erro | `@typescript-eslint/no-unused-vars` | 'useQuery' is defined but never used. |
| `src/pages/admin/page.tsx:1` | Erro | `@typescript-eslint/no-unused-vars` | 'useMutation' is defined but never used. |
| `src/pages/admin/page.tsx:2` | Erro | `@typescript-eslint/no-unused-vars` | 'api' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:64` | Erro | `@typescript-eslint/no-unused-vars` | 'getPizzaBuilderStepOrder' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:178` | Erro | `@typescript-eslint/no-unused-vars` | 'modeLabel' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:367` | Erro | `@typescript-eslint/no-unused-vars` | 'transitionMessage' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:672` | Erro | `@typescript-eslint/no-unused-vars` | 'flavor1Price' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:675` | Erro | `@typescript-eslint/no-unused-vars` | 'flavor2Price' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:700` | Erro | `@typescript-eslint/no-unused-vars` | 'flavor1RemovalLabel' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:703` | Erro | `@typescript-eslint/no-unused-vars` | 'flavor2RemovalLabel' is assigned a value but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:1256` | Aviso | `react-hooks/exhaustive-deps` | The 'requestExit' function makes the dependencies of useEffect Hook (at line 1616) change on every render. To fix this, wrap the definition of 'requestExit' in its own useCallback() Hook. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:2800` | Erro | `@typescript-eslint/no-unused-vars` | 'CollapsedStep' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:2847` | Erro | `@typescript-eslint/no-unused-vars` | 'FutureStep' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:4291` | Erro | `@typescript-eslint/no-unused-vars` | 'PizzaDoubleRemovalSection' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:6628` | Erro | `@typescript-eslint/no-unused-vars` | 'SummaryLine' is defined but never used. |
| `src/pages/catalog/_components/PizzaBuilder.tsx:6651` | Erro | `@typescript-eslint/no-unused-vars` | 'SummaryEditLine' is defined but never used. |
| `src/pages/catalog/_components/ProductSheet.tsx:2` | Erro | `@typescript-eslint/no-unused-vars` | 'ChevronRightIcon' is defined but never used. |
| `src/pages/catalog/_components/pizzaBuilderUtils.ts:229` | Erro | `@typescript-eslint/no-unused-vars` | 'readyForObservation' is assigned a value but never used. |
| `src/pages/catalog/_components/pizzaBuilderUtils.ts:269` | Erro | `@typescript-eslint/no-unused-vars` | 'step' is defined but never used. |
| `src/pages/catalog/page.tsx:1706` | Aviso | `react-hooks/exhaustive-deps` | React Hook useEffect has a missing dependency: 'closeHeaderSurface'. Either include it or remove the dependency array. |
| `src/pages/catalog/page.tsx:1767` | Aviso | `react-hooks/exhaustive-deps` | React Hook useEffect has a missing dependency: 'clearSearchAndRestoreCategory'. Either include it or remove the dependency array. |
| `src/pages/dashboard/_components/TodayAgendaCard.tsx:314` | Erro | `@typescript-eslint/no-unused-vars` | 'cancelAlert' is assigned a value but never used. |
| `src/pages/dashboard/_components/TodayAgendaCard.tsx:739` | Erro | `no-constant-binary-expression` | Unexpected constant truthiness on the left-hand side of a `&&` expression. |
| `src/pages/dashboard/_components/WidgetConfigPanel.tsx:77` | Aviso | `react-hooks/exhaustive-deps` | React Hook useEffect has a missing dependency: 'requestClose'. Either include it or remove the dependency array. |
| `src/pages/dashboard/usuarios/_components/RoleSelect.tsx:18` | Erro | `react-refresh/only-export-components` | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components. |
| `src/pages/login/page.tsx:69` | Aviso | `react-hooks/exhaustive-deps` | React Hook useEffect has a missing dependency: 'ensureSystemOps'. Either include it or remove the dependency array. |
| `src/pages/whatsapp/page.tsx:26` | Erro | `@typescript-eslint/no-unused-vars` | 'ImageIcon' is defined but never used. |
| `src/pages/whatsapp/page.tsx:264` | Erro | `@typescript-eslint/no-unused-vars` | 'priorityBorderClasses' is assigned a value but never used. |
| `src/pages/whatsapp/page.tsx:1085` | Erro | `@typescript-eslint/no-unused-vars` | 'ContextualMenuPopover' is defined but never used. |
| `src/pages/whatsapp/page.tsx:3589` | Erro | `@typescript-eslint/no-unused-vars` | 'CustomerMemoryPreview' is defined but never used. |
| `src/pages/whatsapp/page.tsx:3632` | Erro | `@typescript-eslint/no-unused-vars` | 'CatalogSessionSummary' is defined but never used. |
| `src/pages/whatsapp/page.tsx:3966` | Erro | `@typescript-eslint/no-unused-vars` | 'onSendCatalog' is defined but never used. |
| `src/pages/whatsapp/page.tsx:4388` | Erro | `@typescript-eslint/no-unused-vars` | 'unitLabel' is assigned a value but never used. |
| `src/pages/whatsapp/page.tsx:4427` | Aviso | `react-hooks/exhaustive-deps` | The 'effectiveTransfers' conditional could make the dependencies of useMemo Hook (at line 4494) change on every render. To fix this, wrap the initialization of 'effectiveTransfers' in its own useMemo() Hook. |
| `src/pages/whatsapp/page.tsx:4427` | Aviso | `react-hooks/exhaustive-deps` | The 'effectiveTransfers' conditional could make the dependencies of useMemo Hook (at line 4507) change on every render. To fix this, wrap the initialization of 'effectiveTransfers' in its own useMemo() Hook. |
| `src/pages/whatsapp/page.tsx:4427` | Aviso | `react-hooks/exhaustive-deps` | The 'effectiveTransfers' conditional could make the dependencies of useMemo Hook (at line 4511) change on every render. To fix this, wrap the initialization of 'effectiveTransfers' in its own useMemo() Hook. |
| `src/pages/whatsapp/page.tsx:4565` | Aviso | `react-hooks/exhaustive-deps` | The 'effectiveCustomerConversations' conditional could make the dependencies of useMemo Hook (at line 4584) change on every render. To fix this, wrap the initialization of 'effectiveCustomerConversations' in its own useMemo() Hook. |
| `src/pages/whatsapp/page.tsx:4568` | Aviso | `react-hooks/exhaustive-deps` | The 'effectiveCustomerSessions' conditional could make the dependencies of useMemo Hook (at line 4584) change on every render. To fix this, wrap the initialization of 'effectiveCustomerSessions' in its own useMemo() Hook. |

## Reprodutibilidade das dependências

O package-lock.json permanece intacto. Há divergência anterior entre o ambiente instalado e o lock: React/React DOM instalados 19.3.0 versus lock 19.2.7; Vitest 4.1.11 versus 4.1.10; ESLint 9.39.5 versus 9.39.4. O build e os testes validam o ambiente atual. Não foi realizada instalação limpa com npm ci; reproduzir esse ambiente em checkout limpo ainda precisa de validação isolada, sem atualizar a versão aprovada.

## Fontes da configuração do lint

- [ESLint — configuração flat](https://eslint.org/docs/latest/use/configure/configuration-files).
- [typescript-eslint — configuração recomendada](https://typescript-eslint.io/getting-started/).
- [React — plugin de Hooks](https://react.dev/reference/eslint-plugin-react-hooks).
- A configuração utiliza os presets disponíveis nas versões já instaladas; arquivos gerados, build e node_modules ficam fora da análise. Código manual de frontend, backend, scripts e service worker continua analisado. Não há regras desligadas para ocultar os apontamentos.

## Arquivos candidatos preexistentes

- `convex/_generated/api.d.ts`
- `convex/_generated/server.d.ts`
- `convex/_generated/server.js`
- `convex/catalog/alvoradaCatalogData.ts`
- `convex/catalog/alvoradaMigration.test.ts`
- `convex/catalog/alvoradaMigration.ts`
- `convex/catalog/categories.ts`
- `convex/catalog/products.ts`
- `convex/schema.ts`
- `docs/arquitetura/Catalogo/CATALOG-INSTANCE-ALVORADA-001.md`
- `docs/arquitetura/Catalogo/CATALOG-MODEL-ALVORADA-001.md`
- `docs/arquitetura/Catalogo/M-003.M1.5-Auditoria-Schema-Contratos.md`
- `docs/arquitetura/Catalogo/M-003.M3-Complementos-Upgrades-Pizzas.md`
- `docs/arquitetura/decisoes/pizza.yaml`
- `index.html`
- `package.json`
- `scripts/guards/check-ui-primitives.mjs`
- `src/pages/catalog/_components/PizzaBuilder.contract.test.ts`
- `src/pages/catalog/_components/PizzaBuilder.tsx`
- `src/pages/catalog/_components/ProductSheet.tsx`
- `src/pages/catalog/_components/pizzaBuilderUtils.test.ts`
- `src/pages/catalog/_components/pizzaBuilderUtils.ts`
- `src/pages/catalog/page.contract.test.tsx`
- `src/pages/catalog/page.tsx`
- `src/pages/dashboard/page.tsx`
- `.codex/current-task.yaml`
- `convex/catalog/attendance.test.ts`
- `convex/catalog/attendance.ts`
- `convex/catalog/highlights.test.ts`
- `convex/catalog/highlights.ts`
- `convex/catalog/highlightsUtils.test.ts`
- `convex/catalog/highlightsUtils.ts`
- `convex/catalog/merchandisingUtils.test.ts`
- `convex/catalog/merchandisingUtils.ts`
- `docs/arquitetura/decisoes/DEC-CATALOGO-190-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-191-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-192-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-193-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-194-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-195-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-196-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-197-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-198-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-199-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-200-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-201-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-202-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-203-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-204-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-205-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-206-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-207-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-208-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-209-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-210-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-211-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-212-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-213-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-214-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-215-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-216-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-217-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-218-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-219-fonte.md`
- `docs/arquitetura/decisoes/DEC-CATALOGO-220-fonte.md`
- `public/alvorada-social-share.png`
- `public/alvorada-sw.js`
- `public/catalog/bebidas/coca-cola-v1.jpg`
- `public/catalog/bebidas/fanta-uva-e-laranja-v1.jpg`
- `public/catalog/bebidas/lindagua-sem-gas-v1.jpg`
- `public/catalog/bebidas/tuchaua-guarana-v1.jpg`
- `public/catalog/caldos/caldo-de-carne-v1.jpg`
- `public/catalog/caldos/caldo-de-frango-v1.jpg`
- `public/catalog/cervejas/brahma-v1.jpg`
- `public/catalog/cervejas/original-v1.jpg`
- `public/catalog/cervejas/skol-v1.jpg`
- `public/catalog/lanches/alvorada-burguer-duplo-v1.jpg`
- `public/catalog/lanches/alvorada-burguer-v1.jpg`
- `public/catalog/lanches/americano-v1.jpg`
- `public/catalog/lanches/bauru-v2.jpg`
- `public/catalog/lanches/burguer-favorito-v1.jpg`
- `public/catalog/lanches/burguer-simples-v1.jpg`
- `public/catalog/lanches/cachorro-quente-com-catupiry-v1.jpg`
- `public/catalog/lanches/cachorro-quente-prime-v1.jpg`
- `public/catalog/lanches/cachorro-quente-v1.jpg`
- `public/catalog/lanches/caribe-v1.jpg`
- `public/catalog/lanches/fitness-v1.jpg`
- `public/catalog/lanches/misto-quente-v1.jpg`
- `public/catalog/lanches/suprema-v1.jpg`
- `public/catalog/lanches/tropical-v1.jpg`
- `public/catalog/lanches/x-bacon-v1.jpg`
- `public/catalog/lanches/x-burguer-v1.jpg`
- `public/catalog/lanches/x-calabresa-v1.jpg`
- `public/catalog/lanches/x-egg-bacon-v1.jpg`
- `public/catalog/lanches/x-egg-calabresa-v1.jpg`
- `public/catalog/lanches/x-egg-v1.jpg`
- `public/catalog/lanches/x-salada-com-catupiry-v1.jpg`
- `public/catalog/lanches/x-salada-v1.jpg`
- `public/catalog/lanches/x-tudo-prime-v1.jpg`
- `public/catalog/lanches/x-tudo-v1.jpg`
- `public/catalog/pizzas/banana-doce-de-leite-v1.jpg`
- `public/catalog/pizzas/calabresa-v1.jpg`
- `public/catalog/pizzas/californiana-v1.jpg`
- `public/catalog/pizzas/dois-amores-v1.jpg`
- `public/catalog/pizzas/frango-com-catupiry-v1.jpg`
- `public/catalog/pizzas/frango-com-palmito-v1.jpg`
- `public/catalog/pizzas/frango-v1.jpg`
- `public/catalog/pizzas/lombo-canadense-v1.jpg`
- `public/catalog/pizzas/mediterranea-v1.jpg`
- `public/catalog/pizzas/moda-alvorada-v1.jpg`
- `public/catalog/pizzas/portuguesa-v1.jpg`
- `public/catalog/pizzas/quatro-queijos-v1.jpg`
- `public/catalog/pizzas/strogonoff-file-mignon-v1.jpg`
- `public/catalog/pizzas/tradicional-v1.jpg`
- `public/catalog/porcoes/batata-frita-com-cheddar-e-bacon-v1.jpg`
- `public/catalog/porcoes/batata-frita-v1.jpg`
- `public/catalog/porcoes/calabresa-v1.jpg`
- `public/catalog/porcoes/porcao-mista-v1.jpg`
- `public/catalog/sucos/suco-de-abacaxi-v1.jpg`
- `public/catalog/sucos/suco-de-acerola-v1.jpg`
- `public/catalog/sucos/suco-de-cupuacu-v1.jpg`
- `public/catalog/sucos/suco-de-goiaba-v1.jpg`
- `public/catalog/sucos/suco-de-laranja-com-leite-condensado-v1.jpg`
- `public/catalog/sucos/suco-de-laranja-v1.jpg`
- `public/catalog/sucos/suco-de-maracuja-v1.jpg`
- `public/catalog/sucos/suco-de-morango-v1.jpg`
- `public/icons/alvorada-pwa-192.png`
- `public/icons/alvorada-pwa-512.png`
- `public/manifest.webmanifest`
- `scripts/guards/check-catalog-source.mjs`
- `src/assets/catalog/alvorada-hero-gastronomico-oficial-v1.png`
- `src/pages/catalog/_components/CatalogChoicePrimitives.tsx`
- `src/pages/catalog/_components/CatalogHeroCloseButton.tsx`
- `src/pages/catalog/_components/HeaderSurfaceBackButton.tsx`
- `src/pages/catalog/_components/bagReviewUtils.test.ts`
- `src/pages/catalog/_components/bagReviewUtils.ts`
- `src/pages/catalog/_components/catalogProductImages.test.ts`
- `src/pages/catalog/_components/catalogProductImages.ts`
- `src/pages/catalog/_components/customerPanelLayout.test.ts`
- `src/pages/catalog/_components/customerPanelLayout.ts`
- `src/pages/catalog/_components/productEditTitle.test.ts`
- `src/pages/catalog/_components/productEditTitle.ts`
- `src/pages/catalog/_components/visitorContact.test.ts`
- `src/pages/catalog/_components/visitorContact.ts`
- `src/pages/catalog/customerContact.test.tsx`
- `src/pages/dashboard/_components/CatalogAttendanceSettings.tsx`
- `src/pages/dashboard/_components/CatalogHighlightsSettings.tsx`
- `src/pages/dashboard/_components/CatalogMerchandisingSettings.tsx`

## Protegidos preexistentes

- `docs/arquitetura/RDS-RondonIA-Design-System.md`
- `src/assets/branding/alvorada-signature-horizontal-v2-dark.png`
- `src/assets/branding/alvorada-wordmark-horizontal-v1-dark.png`
- `src/assets/branding/alvorada-wordmark-v2-dark.png`

## Preservados fora da seleção inicial

- `docs/screenshots/**`: 500 arquivos; a relação exata está no snapshot inicial.
- `pnpm-lock.yaml` e `pnpm-workspace.yaml`.
- `public/catalog/lanches/bauru-v1.jpg`.

## Próximo passo para registro

Antes de staging e commit: avaliar apontamentos de lint, confirmar imagens protegidas necessárias, selecionar evidências documentais e obter autorização específica para o contrato do commit. Nenhum guard será alterado para permitir staging durante a limpeza.

## Evidências locais referenciadas

22 dos 500 screenshots aparecem explicitamente pelo caminho ou nome nos documentos e contratos locais. Estes arquivos são candidatos documentais de preservação de referências; a relação não apaga nem declara dispensáveis os demais.

- `docs/screenshots/dashboardmenu-visual-audit/dashboardmenu-comparativo-crop-1024.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/dashboardmenu-visual-audit/dashboardmenu-comparativo-crop-1440.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/dashboardmenu-visual-audit/dashboardmenu-comparativo-crop-320.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/dashboardmenu-visual-audit/dashboardmenu-comparativo-crop-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-active-half-01-metade1-ativa-sem-check-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-active-half-02-metade1-confirmada-metade2-ativa-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-active-half-05-metade1-reaberta-pendente-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-gate-fix-04-metade1-confirmada-metade2-ativa-sem-check-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`, `docs/arquitetura/decisoes/referencias/README.md`.
- `docs/screenshots/m003-pizza-builder-gate-fix-05-ambas-confirmadas-sem-check-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-in-half-02-metade1-calabresa-sem-check-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-search-gate-01-expandida-sem-duplicidade-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`, `docs/arquitetura/decisoes/referencias/README.md`.
- `docs/screenshots/m003-pizza-builder-search-gate-02-detalhe-superficie-sem-input-interno-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-search-gate-05-metade2-mesmo-padrao-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-summary-gate-01-metade1-confirmada-metade2-busca-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-summary-gate-03-busca-retraida-sem-residuo-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`, `docs/arquitetura/decisoes/referencias/README.md`.
- `docs/screenshots/m003-pizza-builder-tone-tabs-01-metade1-ativa-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-builder-tone-tabs-02-metade1-confirmada-metade2-ativa-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-order-01-tipo-aberto-tamanho-abaixo-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-order-02-tipo-recolhido-tamanho-proximo-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-order-03-tamanho-aberto-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`.
- `docs/screenshots/m003-pizza-selection-final-02-tipo-aberto-selecionada-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`, `docs/arquitetura/decisoes/referencias/README.md`, `src/pages/catalog/_components/PizzaBuilder.contract.test.ts`.
- `docs/screenshots/m003-pizza-selection-final-06-tipo-recolhido-sem-cta-408.png` — fonte: `docs/arquitetura/decisoes/pizza.yaml`, `docs/arquitetura/decisoes/referencias/README.md`, `src/pages/catalog/_components/PizzaBuilder.contract.test.ts`.
