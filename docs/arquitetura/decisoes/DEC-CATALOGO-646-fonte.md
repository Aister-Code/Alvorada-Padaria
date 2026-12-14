# DEC-CATALOGO-646 — Abertura do cardápio para operadores da Matriz

Status: approved_later.

## Aprovação

A confirmação do usuário nesta conversa em 20/11/2026 foi “sim, ative só Abrir cardápio para todos os operadores da Matriz. mantenha as permissões de Copiar link e Compartilhar e atualize pelo mesmo atalho do Redmi.”

## Escopo

- Habilitar **Abrir cardápio** no ícone de livro dos cabeçalhos elegíveis para quem está autenticado e opera na Matriz. Reutilizar o menu canônico de `StaffActions` e `CatalogShareAction`.
- Usar a rota existente `/cardapio` quando a sessão não recebe uma URL pública autorizada. Preservar a abertura da URL pública quando ela já é oferecida.
- Manter **Copiar link** e **Compartilhar** condicionados à permissão existente e à URL pública. Preservar as regras das demais unidades, o catálogo e as permissões registradas no servidor.
- A DEC646 amplia a ação de abertura na Matriz em relação à DEC313 e à abertura local para a gerência na DEC614. Validar o menu no painel e nos cabeçalhos operacionais, além do endereço usado no Redmi.

## Fontes locais

- `src/pages/dashboard/_components/StaffActions.tsx` integra o atalho ao painel e à navegação operacional.
- `src/pages/dashboard/_components/CatalogShareAction.tsx` contém as três ações do menu.
- `convex/operations/manualChannels.ts` fornece a permissão de compartilhamento por unidade.
- `src/App.tsx` registra a rota `/cardapio`.
