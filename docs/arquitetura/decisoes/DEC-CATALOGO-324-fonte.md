# DEC-CATALOGO-324 — Fechar pedido na Sacola

Fonte: correção literal do usuário nesta conversa em 2026-10-09.

> quando abre a sacola continua a palavra continuar, nao mais fechar pedido. verifique nos dois modos

## Decisão atual

O CTA da Sacola deve ser Fechar pedido nos modos dia e noite. A mesma ação compartilhada atende todos os produtos da sacola e continua abrindo a etapa Seus dados. Não enviar pedido, cobrar ou alterar preço ao tocar nessa ação.

Esta correção substitui somente a copy Continuar na Sacola descrita nas DEC-CATALOGO-319 e DEC-CATALOGO-323. Os demais comportamentos dessas decisões permanecem: Seus dados com Ir para pagamento, Pagamento com Revisar pedido, revisão com Enviar pedido, modo dia por padrão e abertura no topo.

## Evidência local

- src/pages/catalog/page.tsx, linhas 3317–3331: fallback do rótulo da ação.
- src/pages/catalog/page.tsx, linha 4372: rótulo explícito Continuar na Sacola sem checkout aberto, compartilhado entre dia e noite.
- src/pages/catalog/checkout.test.tsx: jornada parametrizada light/dark, validação de dados e transição para Pagamento.
- src/pages/catalog/customerContext.test.tsx: seletores antigos da mesma ação, incluindo abertura da Sacola e avanço dos dados. Atualizar somente seletores para as copies correntes.

Escopo: rótulo e testes da jornada afetada. Reutilizar ação canônica e preservar regras comerciais, cadastro, preços, envio e navegação.
