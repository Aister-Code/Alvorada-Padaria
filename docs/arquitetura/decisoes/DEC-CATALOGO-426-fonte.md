# DEC-CATALOGO-426 — Contorno mais visível na Grade, alinhado ao catálogo

Status: approved_later. Data: 21/10/2026. Complementa DEC-CATALOGO-424 e preserva DEC-CATALOGO-423.

## Fonte humana verificável

Pedido explícito nesta conversa: “insere um contorno um pouco mais visivel, esta muito fininho, creio que alinhado ao q fizemos no catalogo, pra termos um padrao de sistema erp realmente”.

Screenshot: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-cf0ee562-17b3-4b61-9a31-021ef4030e38.jpg. Cópia preservada em C:/Users/aiste/AppData/Local/AlvoradaERP/qa426/fonte-celular.jpg. Mostra Grade no modo dia com Delivery expandido e contornos muito suaves em Delivery, Balcão, Mesas e demais setores.

## Aplicação autorizada e referência local

- Reforçar exclusivamente o contorno externo da Grade no componente canônico ManagerSectorCard, compartilhado por Delivery, Balcão, Mesas, Encomendas e Pendências, recolhidos ou expandidos. Preservar a Lista livre sem caixa por setor.
- O código anterior usa border border-border/60. Usar espessura de 1,5 px e tom sem transparência extra, para tornar o limite perceptível mantendo o aspecto leve aprovado.
- Referência concreta do catálogo: src/pages/catalog/_components/ProductSheet.tsx utiliza border-[#d9d1c4] em opções e campos (por exemplo, linhas 717, 754 e 783 na captura inicial). O modo noite usa dark:border-[var(--catalog-control-border)], cuja definição compartilhada em src/index.css é #46534b. Reutilizar esses mesmos tons no contorno dos setores, sem mudar o catálogo ou seus tokens.
- Preservar os cantos, respiro, fundo, textos, ícones, contagens, controles e hierarquia existentes. Nenhuma faixa colorida superior, moldura interna adicional ou borda colorida por setor. Não alterar outros controles ou reinterpretar as seleções antigas de comparação como solicitação de mudança.
- Preservar login, autenticação, permissões, pendências, pedidos, backend e navegação; nenhuma migração ou gravação em dados comerciais.

## Verificação

Capturar a árvore suja antes das edições, executar regressões existentes do resumo de setores, lint, build e npm run guard:all. Conferir os componentes reais na Grade dia/noite e a Lista sem contorno usando a prévia existente da DEC424, sem editar esse fixture protegido. Guardar screenshot e prova de que a única mudança de produto está no contorno do ManagerSectorCard. Sem novos testes que apenas espelhem CSS, staging, commit ou push.
