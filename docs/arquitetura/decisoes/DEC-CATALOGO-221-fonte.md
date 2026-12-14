# DEC-CATALOGO-221 — Limpeza técnica preservando o catálogo aprovado

Status: approved_later. Fonte: conversa local de 2026-10-04.

O usuário pediu um passo a passo enumerado, com comunicação após cada etapa, para preparar um bom commit sem alterar o sistema e as configurações já aprovadas. O plano apresentado foi: (1) referência inicial, (2) contrato de limpeza, (3) seleção do pacote, (4) conferência das dependências, (5) formatação restrita, (6) restabelecer lint sem correção automática funcional, (7) testes/build/guards/comparação/prévias e (8) apresentar o pacote; staging e commit dependeriam de autorização explícita posterior. Aprovação recebida: "excelente! implemente".

## Escopo

- Capturar hashes e cópias das alterações preexistentes fora do repositório. Preservar os arquivos antigos, sem exclusão, staging, commit, push ou troca de branch nesta limpeza.
- Formatar somente os 12 arquivos apontados na revisão anterior. Demonstrar que os arquivos de execução correspondem ao Prettier aplicado à cópia inicial e produzem JavaScript equivalente. Não alterar JSX, classes, copy, condições, preço, estado, chamadas, persistência ou dados por iniciativa própria.
- Os contratos de código-fonte existentes continuam verificando os mesmos tokens, condições e ordem. Quando uma asserção literal falhar exclusivamente por quebra de linha ou parênteses redundantes normalizados pelo Prettier, adaptar a comparação para tolerar essa formatação; documentar os pontos exatos e conferir contra a cópia inicial. Não remover testes ou diminuir a cobertura de comportamento.
- Adicionar configuração de ESLint 9 com as dependências já instaladas. Usar recomendações oficiais aplicáveis a JS, TS e Hooks; registrar os apontamentos existentes. Não desligar regras para obter sucesso artificial nem aplicar autofix no sistema. Alterações de funcionamento exigem avaliação própria.
- Manter npm e package-lock.json como referência: README.md já documenta npm, e package-lock.json já está versionado. Preservar todos os manifests, lockfiles, versões e node_modules; não instalar ou atualizar bibliotecas. Os arquivos locais de pnpm permanecem no disco, fora do pacote proposto.
- Preparar documento revisável de arquivos candidatos, arquivos protegidos, screenshots preservados, dependências necessárias e validações. A seleção não autoriza staging, alteração de guard ou inclusão de arquivo protegido.
- Preservar todos os 500 screenshots e todas as imagens existentes. Usar fontes locais para identificar imagens ativas; não apagar variantes substituídas nem substituir marcas.
- Validar a suíte completa, build, lint, formatação restrita, git diff --check, npm run guard:all e comparação com a referência inicial. Conferir os fluxos afetados nas prévias locais sem envio de pedido ou alteração de dados reais.
- Apresentar riscos ou impedimentos concretos em vez de declarar pronto um pacote incompleto. A otimização de bundle pertence a tarefa própria.

## Referências verificáveis

- AGENTS.md: contrato, fontes, baseline, protected_files e proibição de staging/commit sem autorização explícita.
- README.md, seção Instalação/Execução, linhas 18–29: npm install, npx convex dev e npm run dev.
- HEAD 665d8a9d33ef26e5e46f2a978ddd6d91d3388ef5: package-lock.json já versionado; pnpm-lock.yaml e pnpm-workspace.yaml locais não versionados.
- Auditoria anterior em %TEMP%/alvorada-commit-audit-{tests,lint,guards,format}.log: 386 testes em 18 arquivos aprovados; lint sem configuração; 12 arquivos com formatação; guards aprovados.
- Estado prévio em %TEMP%/alvorada-cleanup221-state.json: diretório de cópias, 655 arquivos pendentes, hashes de 1.176 arquivos, HEAD/branch e staging vazio.
- DEC-CATALOGO-220 e fontes das decisões anteriores permanecem referências de comportamento e visual aprovado; esta decisão não as substitui.

## Resultado da implementação

- Os 12 arquivos autorizados foram formatados. JavaScript emitido equivalente em todos os 11 arquivos sem alterações de teste; três comparações textuais no contrato foram adaptadas, mantendo os mesmos tokens e condições: inicialização de createCatalogSession, seleção de highlights e condição do cadastro aberto/em edição. Nenhum teste removido.
- Os 386 testes em 18 arquivos passaram na execução final, incluindo os 69 contratos do catálogo. Build, formatação restrita, git diff --check e guard:all aprovados. JS e CSS principais mantiveram os nomes com hash do build anterior.
- ESLint configurado com os presets das bibliotecas instaladas. O lint executa e aponta 42 erros/10 avisos; avaliação do conteúdo anterior confirma os mesmos 52 diagnósticos. Nenhum diagnóstico novo nem regra silenciada.
- Imagens, dados, schema, manifests, lockfiles, configurações de execução e alterações antigas fora do escopo mantiveram os bytes. Arquivos protegidos permanecem fora do staging.
- Desktop/mobile revisados em 1280×900 e 390×844. Item virtual e montagem temporários encerrados, viewport restaurado, sem pedido enviado ou contato salvo.
- Pacote documental: docs/arquitetura/Projeto/COMMIT-CATALOGO-221.md. O commit continua pendente: revisar lint, dependências protegidas de marca, evidências documentais e reprodutibilidade do lock em tarefa própria. Nenhum staging, commit ou push executado.
