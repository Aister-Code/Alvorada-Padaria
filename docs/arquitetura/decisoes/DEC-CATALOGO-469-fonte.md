# DEC-CATALOGO-469 — retomada fiel do rascunho

Fonte humana: “mostre no mobile como retomar esse rascunho e adicionar um item, para conferir se ele volta para a lista e o contador de pedidos abertos. obs ele poderia ter um destaque para informar que é rascunho”.

A retomada já foi autorizada na [DEC-CATALOGO-468](DEC-CATALOGO-468-fonte.md): adicionar um item válido ao mesmo registro deve devolvê-lo à fila e aos contadores sem antecipar confirmação. O caminho real Adicionar produto estava usando OrderChangeEditor, cujo salvamento comercial encaminha novo trabalho ao preparo. A demonstração anterior verificava a transação do carrinho, mas não esse botão do Histórico.

## Correção necessária ao comportamento aprovado

- Quando a fonte autorizada identificar rascunho editável sem itens ativos e sem comanda, Adicionar produto usa o picker/fichas do catálogo e venda/configuredItems:add. Reutilizar camadas, cabeçalho e mensagens existentes, sem editor visual paralelo.
- Preservar número, cliente, histórico, preço oficial, concorrência e identidade de retentativa. Não abrir novo pedido, confirmar, enviar à produção nem criar alteração financeira para retomar o carrinho vazio.
- Carrinho cancelado, encaminhado ou que recebeu item concorrentemente não deve ser retomado silenciosamente. O servidor conserva suas validações existentes. Pedidos em andamento usam o editor comercial anterior; comandas mantêm seu fluxo próprio.
- Demonstrar Histórico → Adicionar produto → inclusão → Abertos/contador com componentes reais e funções reais em convex-test isolado, por transporte interativo local. Impedir gravações de atendimento real pela prévia.

## Destaque

A observação do usuário autoriza apresentar uma proposta de destaque. Um novo selo será mostrado separadamente para avaliação, sem alterar a aparência de produção antes de aprovar a proposta. O texto Rascunho atual permanece no Histórico.

Fontes verificáveis: pedido acima, DEC468, OrderActionsMenu.tsx, OrderChanges.tsx, operations/changes.ts e a transação canônica venda/configuredItems.ts. Complementos ativos: DEC447/448 e DEC341.
