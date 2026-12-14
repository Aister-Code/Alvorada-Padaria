# DEC-CATALOGO-223 — Instalação limpa isolada e seleção documental do pacote

Status: approved_later. Fonte: conversa local de 2026-10-04.

No fechamento da DEC-CATALOGO-222, foi informado: "Antes do commit, restam a validação da instalação limpa e a liberação dos três arquivos protegidos necessários." O usuário respondeu: "pode realizar". Esta decisão autoriza essas duas etapas de preparação; staging, commit e push continuam sem autorização específica.

## Escopo

- Capturar hashes e cópias anteriores, preservando o repositório sujo, HEAD, branch, staging e ambiente de preview.
- Preparar uma cópia isolada fora do workspace a partir do HEAD e da seleção explícita de alterações acumuladas. Não copiar node_modules, builds anteriores, Git interno ou arquivos de ambiente com credenciais.
- Executar npm ci usando package.json e package-lock.json existentes, sem instalar/atualizar dependências no checkout principal ou regenerar manifests/locks. Conferir as versões efetivas e executar lint, testes e build na cópia.
- Incluir na seleção documental os três arquivos necessários já apresentados: src/assets/branding/alvorada-signature-horizontal-v2-dark.png, src/assets/branding/alvorada-wordmark-v2-dark.png e docs/arquitetura/RDS-RondonIA-Design-System.md. A liberação se limita ao conteúdo preexistente e aos hashes anteriores; não autoriza editar design/branding nem incluir a imagem substituída que não é importada.
- Conferir a seleção dos arquivos das etapas 221/222 e suas referências documentais, gerando um manifesto revisável com caminhos/hashes e exclusões explícitas. Manter todos os arquivos locais excluídos da seleção no disco.
- Usar os guards existentes, sem enfraquecer verificações. Não realizar staging, commit, push, reset, stash, pull, rebase, alteração de branch ou chamadas reais ao backend.
- Se a instalação limpa falhar ou exigir mudanças em manifest, lock ou código protegido, registrar o erro e preparar a correção para aprovação específica; esta etapa não aprova mudanças funcionais, de dependência ou de schema.

## Evidências locais

- COMMIT-CATALOGO-221.md: alterações anteriores, provas de preservação e dependências necessárias para um checkout completo.
- src/pages/catalog/page.tsx: imports das duas imagens de branding liberadas.
- src/pages/catalog/page.contract.test.tsx: verificações da seção Primitivas Canônicas de Popovers e de OptionPill, ActionRow e CanonicalChevron presentes no diff de RDS.
- README.md: instalação npm; package-lock.json: versões travadas existentes. O ambiente atual diverge em React/React DOM, Vitest e ESLint, conforme relatório da etapa 221.
- %TEMP%/alvorada-release223-state.json: referência de todos os arquivos anteriores e staging vazio. Os hashes dos três arquivos serão incluídos no manifesto; todos devem permanecer idênticos ao fim da tarefa.

## Fechamento esperado

Informar resultados da instalação limpa, lint, testes, build, guards e comparação de preservação. Apresentar a seleção concreta do pacote antes de solicitar autorização específica para registrar o commit.

## DEC-CATALOGO-224 — Autorização do staging e commit local

Status: approved_later. Fonte: conversa local de 2026-10-04.

Após apresentar o manifesto COMMIT-CATALOGO-223.json, com exatamente 198 arquivos e hash SHA-256 5661abc633295610a539178cef88f9d8fe614c2c3b21268e05c43707e9f72ceb, foi perguntado: "Autoriza o staging e o commit local desse pacote?" O usuário respondeu: "autorizo". A resposta autoriza selecionar esses 198 arquivos no index e registrar um commit local na branch existente feature/m005-caixa, sobre o HEAD 665d8a9d33ef26e5e46f2a978ddd6d91d3388ef5. Não autoriza push.

### Escopo autorizado e preservação

- Registrar somente a seleção explícita do manifesto, incluindo suas evidências e documentos aprovados. Não incluir automaticamente diretórios ou as 482 pendências excluídas.
- Preservar todos os bytes de execução, imagens, preços, configurações comerciais, schema, manifests, locks e dependências. As únicas edições desta etapa são o contrato, o registro de decisões, esta fonte, o relatório e o manifesto, para registrar a autorização e o procedimento do commit. Não alterar funcionalidades ou guards.
- Capturar uma referência integral anterior, conferir novamente os hashes aprovados e arquivar o manifesto original e a baseline anterior em %TEMP%/alvorada-commit224-state.json e no diretório de cópias indicado nesse arquivo.
- Declarar os 198 arquivos selecionados e a baseline ignorada em allowed_files; proteger todos os outros arquivos presentes na referência. Executar guard:all com staging vazio antes de selecionar o pacote, respeitando o guard existente que exige index vazio.
- Conferir os nomes e blobs do index contra a seleção aprovada antes do commit. Usar o título e a mensagem propostos no manifesto. Conservar os arquivos excluídos no disco e não realizar push, pull, reset, stash, rebase, troca de branch ou chamadas ao backend.
- Após o commit, comparar os 198 caminhos e blobs registrados, o parent, a branch, os bytes locais e as 482 exclusões com a referência anterior. Só então capturar a baseline correspondente ao novo HEAD, mantendo a cópia anterior e a prova externa. Executar guard:all novamente com index vazio, sem modificar nem enfraquecer qualquer guard.

### Fechamento esperado

Informar o identificador do commit local, as decisões 223/224, os resultados das validações e a preservação das 482 pendências excluídas. A instalação limpa, os 387 testes, o lint e o build da DEC-CATALOGO-223 continuam como evidência do conteúdo de execução, que permanece idêntico nesta etapa. A prova externa do commit fica em %TEMP%/alvorada-commit224-proof.json, evitando inserir o hash do próprio commit em um arquivo integrante dele.
