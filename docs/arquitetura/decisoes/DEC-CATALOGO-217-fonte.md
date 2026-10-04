# DEC-CATALOGO-217 — Confirmação e edição do contato local

Status: approved_later. Fonte: conversa local de 2026-10-04.

O usuário pediu sinalização após Salvar e uma opção de editar o cadastro, como nos produtos. A proposta apresentada foi mostrar "Dados salvos!" no aviso breve existente e disponibilizar "Editar dados" abaixo da saudação, abrindo o mesmo formulário preenchido com Salvar e Cancelar. Cancelar mantém os dados anteriores; Salvar atualiza e confirma novamente. Aprovação explícita: "perfeito, implemente".

## Escopo aprovado

- Mostrar `toast.success("Dados salvos!")` somente após gravação local bem-sucedida, tanto na identificação inicial quanto na edição. Preservar falha com formulário aberto e aviso da DEC-CATALOGO-216.
- Reutilizar o componente canônico `ActionRow` para "Editar dados" abaixo da saudação interna e reutilizar `CustomerPanel`, seus campos, validação e ações fixas.
- Ao editar, preencher nome e celular com os dados atuais e exibir "Cancelar" como ação secundária. Cancelar restaura o rascunho a partir dos dados salvos e volta à saudação sem gravar nem mostrar sucesso. A identificação inicial preserva "Agora não".
- Preservar a confirmação existente de descarte para X, Escape e clique externo quando houver alteração não salva, incluindo durante a edição. Ao reabrir a edição, usar os dados salvos e não um rascunho abandonado.
- Aplicar ao formulário em edição a mesma posição abaixo do ícone, adaptação ao viewport/teclado e supressão de Ajuda já aprovadas para a identificação inicial.
- Preservar DEC-CATALOGO-116 (nome privado e ausência de verificação), 117 (somente funções disponíveis), 214 (escala tipográfica), 215 (ações acessíveis) e 216 (persistência e Horários uniforme). Sem backend, autenticação, inscrição promocional, novos contatos reais ou alterações em produtos.

## Evidência e validação

`src/pages/catalog/page.tsx`: `handleVisitorContactSave` já distingue falha/sucesso; `CustomerPanel` tem formulário e saudação; `ActionRow` é o controle canônico do menu. O formulário adaptável e `customerDraftDirty` precisam incluir a edição sem transformar o contato salvo em anônimo.

Testar a página com armazenamento isolado: confirmação inicial, edição preenchida, Cancelar sem alterar dados, gravação editada e recuperação após nova montagem, falha sem confirmação, descarte e reabertura. Validar visualmente mobile/desktop e viewport reduzido, contratos, build e `npm run guard:all`. Linha de base anterior em `%TEMP%/alvorada-dec217-before-contract.json`, página anterior em `%TEMP%/dec217-before-page.tsx`. Sem staging, commit ou push.
