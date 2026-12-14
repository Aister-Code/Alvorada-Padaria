# DEC-CATALOGO-497 — Rótulos no início da linha

## Solicitação e aprovação

Em 29/10/2026, após conferir o preview da DEC496, o usuário instruiu: “o retiradas deve seguir a mesma logica, colmecando no inicio da linha. implemente”. A aprovação é direta. Foi informado que Retiradas começa em linha própria dentro da metade correspondente, seguindo a mesma lógica para Adicionais e demais detalhes estruturados e preservando os dados/estilo.

## Fonte local verificável

OrderItemDetailText.tsx:notePartsContent concatena rótulo e contexto com ponto médio; os blocos de metade da DEC496 também colocam esse separador entre o título e Retiradas. As capturas qa-sequencia-metades-496/mobile-dia.jpg e mobile-noite.jpg, junto de desktop-metrics.json, demonstram o rótulo após o sabor. Os metadados OrderItemNotePart contêm label/context/text; a guarda exige equivalência exata com note antes de formatar. OrderItemDetailLabel fornece a cor/seminegrito existentes. OperationalSaleReceipt reusa o renderizador no PDV, edição, Mesas, fichas compactas e versões históricas conforme DEC496.

## Implementação autorizada

Cada rótulo estruturado começa em linha própria: Retiradas, Adicionais e os equivalentes já existentes Observação, Borda, Tamanho. Na metade, o título/sabor ficam antes; abaixo vêm os detalhes daquela metade, sem misturar ou repetir o contexto. Contextos gerais estruturados também ficam antes de seus rótulos. Dados gerais continuam antes de 1ª metade e 2ª metade. Manter numeral/palavra juntos e a ordem dos itens/valores.

Alterar somente a apresentação canônica de separadores e linhas; sem fonte, cor, margem, ícone, controle, divisória ou texto novos. Os valores podem quebrar normalmente conforme largura/escala. A nota editável e noteParts não são alterados. Texto livre não é interpretado; sem metadados ou com divergência, apresentar a string literal intacta. Essa nova instrução substitui a concatenação em linha dos rótulos estruturados que restava das DEC496/487, preservando as demais regras. Sem mudanças de preço, quantidade, personalização, histórico, edição, preparo, pagamento, contador, backend ou permissões.

## Verificação

Testar Retiradas em linha própria sob cada metade, rótulos gerais e equivalentes com o mesmo comportamento, valores idênticos em contextos distintos, numeral sem quebra, nota livre/metadados divergentes e callback de edição recebendo dados originais. Reusar a sessão em memória da DEC496 com retiradas cadastradas; conferir mobile/desktop em dia/noite. Executar tipos, lint/formato afetados e npm run guard:all. Sem mutações reais, schema/índices, staging, commit ou push.
