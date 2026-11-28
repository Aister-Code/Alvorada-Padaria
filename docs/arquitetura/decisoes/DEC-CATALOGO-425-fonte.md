# DEC-CATALOGO-425 — Restaurar somente o login geral no mobile

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “preciso fazer novo login, mas a tela do login geral esta desconfigurada, ajuste por gentileza, somente ela”.

Screenshot: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-5724f36a-579b-495e-85f6-27e228c624ce.jpg. Cópia preservada em C:/Users/aiste/AppData/Local/AlvoradaERP/qa425/fonte-celular.jpg. Mostra o teclado numérico aberto, Usuário, Senha e Entrar visíveis, mas a marca oficial ausente da área superior.

## Aplicação autorizada

- Reparar exclusivamente o posicionamento e a rolagem do login geral conforme o visual já aprovado nas DEC-CATALOGO-399, 400 e 401. Conservar marca, dimensões, tipografia, espaços, cores, alternância direta de modo e centro visual elevado em 32 px com teclado fechado.
- Tratar o deslocamento automático que pode ocorrer depois da abertura do teclado ou da mudança de campo. Quando marca e campo em foco couberem juntos, restaurar o início da área interna sem alterar o foco. Quando não couberem, manter a revelação canônica do campo e acesso ao restante por rolagem.
- Preservar a rolagem intencional por toque, roda ou teclas de navegação; respeitar zoom, rotação, fechamento e suspensão para o diálogo de recuperação. Evitar rolagem automática na aplicação do foco inicial já existente.
- Fontes verificáveis de implementação: src/pages/login/page.tsx, src/pages/login/useLoginKeyboardViewport.ts e seus testes; referência visual e regras anteriores em DEC-CATALOGO-399-fonte.md, DEC-CATALOGO-400-fonte.md e DEC-CATALOGO-401-fonte.md. Reutilizar AlvoradaLogo, OperatorIdField, Button e getCheckoutFieldScrollTop sem modificar os componentes compartilhados.
- Preservar autenticação, ID/PIN, credenciais, validações, recuperação, permissões, dados e todas as demais telas. Nenhuma alteração de backend, dependências, configuração global ou preferências reais do usuário.

## Validação

Registrar a árvore suja antes das edições. Reproduzir o deslocamento posterior à abertura do teclado e verificar a correção, rolagem manual, área insuficiente, foco e valores preservados. Executar testes existentes do login, lint, build e npm run guard:all. Verificar login real em prévia isolada móvel nos dois temas, guardar evidência local e comparar escopo com o snapshot inicial. Não preencher credenciais reais, autenticar ou solicitar recuperação. Não alegar teste físico do celular. Sem staging, commit ou push.
