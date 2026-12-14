# DEC-CATALOGO-702 — Edição auditável de períodos avulsos de entrega

Aprovação explícita na conversa: “Sim, aprovo a DEC-CATALOGO-702 e autorizo atualizar o contrato e a linha de base. Implemente a edição: antes de iniciar, entregador, início e fim; em andamento, só o fim, com registro para auditoria. Atualize o mobile pra eu conferir.”

O print `codex-clipboard-ac819b26-8703-47fd-9943-75ead166c8fc.jpg` mostra a lista de períodos avulsos no menu do Delivery, com **Remover período**. A edição aprovada abre no próprio cartão, com os dados atuais preenchidos. Mantém as permissões por unidade da DEC-CATALOGO-382, os períodos originais da DEC-CATALOGO-565 e as exceções de escalas recorrentes da DEC-CATALOGO-691.

1. Períodos futuros permitem editar entregador, início e fim. Períodos em andamento mantêm entregador e início e permitem ajustar o fim. Períodos encerrados ou removidos não oferecem edição.
2. O Convex valida o estado do período no momento do salvamento e registra autoria, data, valores anteriores e novos. A operação é idempotente, mantém o ID do período e preserva os vínculos já registrados em pedidos e maquinetas.
3. Validar a edição e atualizar o preview mobile local.
