# DEC-CATALOGO-216 — Nome salvo e painel de Funcionamento uniforme

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Evidência e aprovação

O usuário informou: "eu salvei meu nome e celular, mas nao ficou salvo" e pediu o ajuste da tela de horários ao padrão das demais telas de avisos. Ao esclarecer o resultado, confirmou: "Continuam preenchidos, mas não aparece meu nome".

A análise de `src/pages/catalog/page.tsx` identificou que `initialVisitorContact` recupera os campos, mas `initialCustomerNameFromUrl` considera somente a URL; `handleVisitorContactSave` não atualiza `customerName` e oculta falhas de armazenamento. O painel `CatalogHeaderFunctioningPanel` força `lightSurface` e a superfície status possui paleta própria mesmo no modo escuro.

Proposta apresentada: registrar DEC-CATALOGO-216, usar o nome salvo na saudação interna "Olá, Aister!", manter apenas o ícone no cabeçalho e alinhar fundo, bordas, título e espaçamento de Horários aos demais avisos. Aprovação explícita do usuário: "entendi, aprovado".

## Escopo aprovado

- Recuperar o nome do contato local ao abrir o catálogo sem nome explícito na URL. Preservar a prévia `cliente=novo` e os nomes explícitos existentes.
- Após salvar com sucesso, atualizar a identificação interna imediatamente, mantendo o contato no mesmo armazenamento e sem verificação fictícia.
- Se o armazenamento estiver indisponível, manter o formulário e o rascunho e informar que o salvamento não foi concluído; não simular sucesso. Mensagem operacional: "Não foi possível salvar neste navegador. Tente novamente."
- Reutilizar `PopoverTitle`, `PrimaryInfo`, `SecondaryInfo`, `SectionLabel` e o X canônico. Funcionamento usa a mesma superfície clara/escura dos demais painéis do cabeçalho, título compacto canônico e divisórias adequadas aos dois temas.
- Preservar horários, agendamento visual, contatos reais, validação, dimensões horizontais, escala tipográfica e a adaptação ao teclado da DEC-CATALOGO-215. Não criar nova camada global de fundo, cadastro no backend, inscrição promocional ou selo de verificado.

## Fontes preservadas e validação

DEC-CATALOGO-116 mantém identificação privada e ausência de verificação; DEC-CATALOGO-117 limita funções disponíveis; DEC-CATALOGO-214 mantém tipografia escalável; DEC-CATALOGO-215 mantém ações do formulário acessíveis.

Validar leitura e gravação com armazenamento isolado, recuperação após recarga, falha de gravação e comportamento das prévias. Revisar horários nos temas claro/escuro e texto ampliado. Executar contratos, build e `npm run guard:all`. Linha de base anterior em `%TEMP%/alvorada-dec216-before-contract.json`; página e contratos anteriores em `%TEMP%/dec216-before-page.tsx` e `%TEMP%/dec216-before-page-test.tsx`. Sem staging, commit ou push.
