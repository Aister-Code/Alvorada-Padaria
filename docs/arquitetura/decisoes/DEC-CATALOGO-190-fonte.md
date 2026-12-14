# DEC-CATALOGO-190 — Fonte de aprovação

Conversa local de 2026-10-03, registrada antes da implementação.

O usuário solicitou: “o numero para iniciarmos pode ser o +55 69 99272-0689. ajuste a copy e crie o caminho para esse celular, tbm jah deixe a opcao de ajuste na tela do gerente.”

Escopo apresentado: copy “Falar com atendente”; destino inicial +55 69 99272-0689; configuração do gerente com até três contatos, apenas um ativo, seleção pelo componente canônico e salvamento persistente.

Foi solicitado registrar esse escopo como DEC-CATALOGO-190 e atualizar o contrato com os arquivos necessários. Resposta do usuário: “aceito, pode implementar, inclusive logo mais vamos ajustar tudo que precisamos da tela do gerente, mas com calma passo a passo depois que finalizarmos os detalhes do catalogo.”

Referências locais de implementação: src/pages/dashboard/page.tsx (ação Ajustes do gerente); src/pages/catalog/_components/CatalogChoicePrimitives.tsx (CatalogChoiceMarker); convex/auth/operators.ts (autenticação de operador com PIN).

Limites: WhatsApp somente; sem chat interno, transferência automática ou mudanças gerais na tela do gerente. Campos e ações reutilizam Button/Input e o marcador canônico. Escrita exige operador gerente ativo e confirmação de PIN pelo padrão de autenticação existente.
