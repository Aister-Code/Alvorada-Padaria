# DEC-CATALOGO-213 — Visibilidade da faixa da sacola fechada

Status: aprovado na conversa local de 2026-10-04.

## Fonte e aprovação

O usuário solicitou avaliar um aumento do ícone e das letras na faixa da sacola fechada, mantendo harmonia e proporcionalidade.

Proposta aprovada: ícone de 22 para 24 px; “Sacola” de 11 para 13 px em negrito; valor e “Ajuda” de 11 para 12 px; pequeno aumento proporcional do contador; manter a faixa com 48 px de altura e respeitar o ajuste de letras do usuário.

Aprovação: "excelente, implemente".

## Escopo e evidências

- `src/pages/catalog/page.tsx`: faixa em `motion.footer`, ícone `ShoppingBagIcon`, título/valor, contador e controle canônico `CatalogHelpTrigger`.
- Ícone 24 px. Título, incluindo a microconfirmação existente, 13 px com escala do catálogo. Valor 12 px com escala existente. Contador passa de 16 para 18 px e texto de 9 para 10 px com escala do catálogo.
- Ajuda 12 px somente no contexto da faixa fechada, usando herança de token no controle canônico. Outras superfícies de Ajuda mantêm sua tipografia.
- Preservar altura 48 px, larguras, posicionamento, cores, bordas, animações, copy, interação, sacola aberta e montagem dos produtos.
- Substitui apenas as dimensões anteriores do ícone e tipografia desta faixa em DEC-CATALOGO-072 e decisões posteriores; os demais comportamentos continuam aprovados.
- Linha de base anterior: `%TEMP%/alvorada-sacola-dec213-before-contract.json`; página anterior em `%TEMP%/dec213-before-page.tsx`.

## Validação

Contratos existentes, build, `npm run guard:all` e revisão desktop/mobile com item na sacola. Conferir escala ampliada, altura e ausência de cortes/sobreposição. Não enviar pedidos, não realizar staging, commit ou push.
