# DEC-CATALOGO-647 — Vitrine e campanhas do cardápio

Status: approved_later.

A fonte visual aprovada é `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/alvorada-campanhas-cardapio.html`. O usuário pediu “implemente, sem alterar a estrutura ja aprovada do cardapio ou demais elementos do sistema”. Confirmou com “sim” após a apresentação do escopo da DEC647.

- Usar somente a faixa atual da capa. Até três posições com foto ou vídeo silencioso e tempo individual. A capa é o retorno quando não há mídia em exibição e pode ocupar uma das posições. Setas, deslize e indicadores navegam. A imagem abre o produto existente.
- Acrescentar gestão das campanhas da Matriz, com programação, histórico e peças verticais salvas para compartilhar pelo aparelho. Vincular opcionalmente a uma conta de despesa cadastrada.
- Registrar a origem da promoção no pedido, por item, de forma independente de preço e pagamento. Mostrar campanhas e resultados por unidade, período de conclusão e campanha. Usar fatos financeiros já registrados e o valor vigente dos itens, excluindo o frete.
- Preservar o checkout e a operação por unidade. A Matriz é a unidade que recebe pedidos do cardápio público nesta etapa. Exibir resultados somente de fatos reais, com filtros limitados às unidades da sessão.

Referências locais: `src/pages/catalog/page.tsx` para a capa e a abertura de produto, `convex/catalog/requests.ts` para a submissão da Matriz, `convex/operations/financeHelpers.ts` para o fato de conclusão e `convex/operations/accounting.ts` para as contas cadastradas.
