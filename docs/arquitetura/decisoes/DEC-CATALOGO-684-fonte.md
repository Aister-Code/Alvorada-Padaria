# DEC-CATALOGO-684 — Representação operacional até o código 999

Em 26/11/2026, o usuário aprovou nesta conversa a DEC-CATALOGO-684, a atualização do contrato e da linha de base e a implementação da alternância até 999, incluindo Marcos 965 e o registro de quem aceitou o repasse.

- Ampliar o limite numérico da representação operacional de DEC-CATALOGO-606 para 999 inclusive. O colaborador precisa estar ativo, ter perfil operacional elegível e pertencer à unidade. O proprietário pode representar os colaboradores elegíveis. Para o gerente, a autorização continua por unidade e colaborador, com Operar para efetuar o aceite.
- Aplicar a regra ao Caixa Marcos 965 na Matriz conforme [DEC-CATALOGO-681](DEC-CATALOGO-681-fonte.md). O aceite continua vinculado ao destinatário do repasse, e o Histórico de representação identifica o executor e o destinatário com a ação Aceitar repasse, nome já usado no Fechamento de caixa.
- A abertura do turno continua condicionada às confirmações exigidas no fechamento. O titular do novo turno e as pendências do repasse seguem [DEC-CATALOGO-683](DEC-CATALOGO-683-fonte.md).

Evidências locais da regra e da autoria em `convex/auth/delegationModel.ts`, `convex/auth/sessionUtils.ts`, `convex/operations/cashShift.ts` e `src/pages/caixa/_components/CashShiftPanel.tsx`.
