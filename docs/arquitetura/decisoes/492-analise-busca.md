# Busca por nomes imperfeitos — análise e proposta, sem implementação

## Evidência atual

Em 29/10/2026 o usuário mostrou a busca Ater sem resultados e perguntou como ampliar variações como ater/water, enumerando os elegíveis. convex/textSearch.ts:rankNameMatch permite um erro para termos de quatro a sete letras e dois a partir de oito; termos menores que quatro não recebem aproximação. Ignora acentos, caixa e espaços e considera transposição. orderCardHelpers.ts:orderContactMatchRank preserva telefone e protocolo nas regras numéricas atuais. A consulta direta da função existente confirmou:

| Consulta | Nome hipotético | Distância de edição | Regra atual              |
| -------- | --------------- | ------------------- | ------------------------ |
| aiter    | Aister          | 1                   | encontra                 |
| ater     | Aister          | 2                   | não encontra             |
| ater     | Aiter / Aster   | 1                   | encontra, se cadastrados |
| water    | Walter          | 1                   | encontra, se cadastrado  |
| water    | Aiter / Aster   | 2                   | não encontra             |
| water    | Aister          | 3                   | não encontra             |

Isso explica o caso com Aister; não há evidência de cadastro real de Walter ou Aster. Nomes de exemplo não devem ser acrescentados à base para justificar a busca.

## Proposta para aprovação

1. Manter correspondências diretas primeiro. Em seguida ordenar por menor distância e maior semelhança proporcional; manter os desempates operacionais existentes e paginação explícita. O campo mantém o texto digitado.
2. Ampliar nomes com quatro ou mais letras para até dois erros por termo, exigindo semelhança proporcional mínima de 60% (1 − distância / maior comprimento). Assim ater alcança Aister sem liberar indiscriminadamente todos os nomes curtos.
3. Para consultas com cinco ou mais letras, oferecer depois um grupo Outras aproximações, de menor confiança, com até três erros e semelhança mínima de 50%. Assim water pode apresentar Aister nessa faixa, mas Walter (uma alteração) e Aiter (duas), se cadastrados, aparecem antes. Não fazer correção automática nem selecionar um resultado pelo operador. Esses limiares são proposta nova, não mudança aprovada nesta tarefa.
4. Acentos, caixa, termos fora de ordem e transposição continuam cobertos. Nenhuma tolerância adicional a números de pedido, telefone, CPF, código, valores ou quantidades. Respeitar unidade, papel, atribuição, escopo, limite de consulta e cursores. Manter as tags temporárias de etapa e cores da DEC491; abrir na etapa real e retornar ao contexto inicial conforme DEC490.
5. Produtos recebem a mesma política somente no nome; códigos e medidas numéricas continuam precisos. Descrição/ingredientes e filtros de categoria/tamanho/disponibilidade conservam o comportamento atual. Não usar aproximação para deduzir retirada, adicional ou ingrediente.

## Elegíveis verificados

1. **Balcão e PDV — busca de pedidos/cliente.** convex/venda/presencial.ts e operations/orderSearch.ts usam orderMatchesSearch/orderContactMatchRank; a pesquisa entre etapas conserva permissões e retorno.
2. **Mesas/comandas.** convex/venda/mesas.ts usa orderMatchesSearch; o mesmo filtro cobre nome do cliente associado à comanda.
3. **Atendimento/Delivery.** convex/catalog/tracking.ts e catalog/operationalOverview.ts usam orderMatchesSearch, incluindo os consumidores da recepção e setores do WhatsApp.
4. **Entregas/entregador.** convex/operations/dispatch.ts usa orderMatchesSearch em filas e históricos com acesso autorizado.
5. **Encomendas.** convex/encomendas/orders.ts usa matchesOrderContact.
6. **Históricos dos módulos acima.** Mesmas consultas nativas e orderSearch, mantendo cancelados e rascunhos e o acesso de origem.
7. **Cadastro e seleção de clientes.** convex/clients/manage.ts:similarClientPage usa rankNameMatch; src/pages/clientes/page.tsx e CustomerPicker.tsx consomem a lista. A seleção reutilizada no PDV/Mesas/Encomendas recebe o mesmo comportamento, sem criar cadastro automático.
8. **Produção/preparo.** convex/production/board.ts usa orderMatchesSearch para cliente e matchesOrderContact para produto; catalog/preparation.ts e venda/presencialPreparation.ts usam a mesma regra para pedidos.
9. **Conferência/cestas.** convex/operations/fulfillment.ts:queue e baskets.ts consultam orderMatchesSearch. Aplicar somente aos filtros de nome já existentes.
10. **Caixa e Financeiro.** convex/caixa/vendas.ts e operations/finance.ts consultam orderMatchesSearch, preservando escopo financeiro.
11. **Produtos no PDV e Mesas.** OperationalSaleEntry.tsx usa rankNameMatch para nomes e é reutilizado em venda/page.tsx e presencial/TablesPanel.tsx. Preservar o caminho exato de código de barras/documentKey.
12. **Produtos do cardápio público e sabores no montador de pizza.** catalog/page.tsx usa getProductSearchText(...).includes(normalizedTerm); PizzaBuilder.tsx usa normalizePizzaTerm(...).includes(term). Hoje são buscas literais diferentes e exigem alinhamento explícito para aplicar tolerância a nomes, mantendo filtros e descrições atuais. Não mudam automaticamente apenas por ampliar rankNameMatch.

Este documento não aprova nem implementa a nova política. Nesta tarefa, as funções de busca e seus consumidores continuam protegidos; somente a apresentação dos rótulos de metade foi autorizada para implementação.
