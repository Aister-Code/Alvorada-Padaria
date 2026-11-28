# DEC-CATALOGO-456 — Incluir direto e quantificador proporcional

Instrução humana de implementação nesta conversa em 25/10/2026:

> os sinais de mais e menos devem ser proporcionais aos numeros da quantidade, para mantermos a harmonia; ao clicar em incluir a pizza ela jah deve ir para lista de itens inclusos no pdv e o cursor piscando na caixa de busca vbazia, pos a quantidade e os demais detalhes jah foram escolhidos ; considere assim para todos os elegiveis, liste-os e implemente

## Regra aprovada e precedência

1. Mais e menos do quantificador canônico acompanham a apresentação do número: base 22 px, negrito e escala de leitura existente. Conservar áreas de toque, superfícies, cores, mínimos/máximos e bloqueios. A exibição 01–09 e os pesos da DEC454 permanecem íntegros.
2. No PDV e nas mesas, a ação final Incluir de uma ficha já configurada deve lançar diretamente os itens com quantidade, tamanho, opções, retiradas, adicionais e observação escolhidos. Sucesso fecha a ficha, atualiza a lista e o total, limpa a busca, recolhe a faixa de lançamento e devolve o foco à busca vazia. Não exigir outro Adicionar para repetir a confirmação.
3. A regra vale para pizzas de um/dois sabores e produtos elegíveis ao ProductSheet, incluindo tamanhos, opções e peso. Produtos simples, cuja quantidade é escolhida fora de ficha, preservam Adicionar/Enter. Edições preservam sua ação Salvar e o destino correspondente; não viram novas inclusões.
4. Uma confirmação gera somente uma chamada de inclusão; bloquear reenvio enquanto salva. Se falhar, manter a ficha com as escolhas para tentar novamente, com o retorno de erro canônico e as validações de servidor existentes. Não alterar identidade, cadastro, histórico, preço oficial, cálculos, autorização financeira ou outras contas.
5. Esta decisão substitui apenas a confirmação duplicada da ficha seguida de Adicionar prevista no lançamento da DEC446. As demais regras da DEC446 continuam ativas. Preservar imagens DEC453, quantidade DEC454 e nomes/busca contextual DEC455, dia e noite.

## Elegíveis e fontes locais

- `src/pages/catalog/_components/CatalogItemActions.tsx`, `CatalogItemQuantity`: fonte única dos sinais e números. Reutilizado em ProductSheet, PizzaBuilder (quantidade da pizza e adicionais), sacola pública, Carrinho do PDV e editores completos.
- `src/pages/catalog/_components/OperationalSaleEntry.tsx`: lançamento compartilhado por `src/pages/venda/page.tsx` e `src/pages/presencial/TablesPanel.tsx`. Hoje `closeConfiguration` converte os itens configurados em seleção intermediária e exige Adicionar novamente. Corrigir nesse componente, preservando os callbacks de gravação existentes.
- `src/pages/presencial/TablesPanel.tsx`: a primeira inclusão troca a comanda sem consumo pelo cartão de conta aberta, desmontando o estado local de lançamento. Manter a intenção de lançamento por ID da comanda no ancestral estável para preservar a busca aberta e recuperar o cursor nessa transição, sem afetar outras contas. Escopo ampliado antes dessa edição; linha de base inicial e checkpoint anterior preservados externamente.
- `src/pages/catalog/_components/PizzaBuilder.tsx`, `handleAdd`: já emite as unidades escolhidas e fecha a montagem. A conversão canônica `operationalInputs` agrupa as unidades pelo mesmo itemKey; não sobrescrever a quantidade com o campo externo do lançamento.
- `src/pages/catalog/_components/ProductSheet.tsx`: emite o produto configurado e a quantidade escolhida, inclusive peso, antes de fechar. Conservar esse contrato.
- `src/pages/catalog/_components/OperationalCatalogLayer.tsx`: superfície/foco canônicos, com propriedade busy e destino de retorno. Reutilizar sua proteção e o padrão de fieldset bloqueado durante gravação dos editores existentes.
- `src/pages/catalog/_components/OperationalProductPicker.tsx`: já conclui a inclusão configurada em sua confirmação final. Preservar esse fluxo e aproveitar os sinais canônicos compartilhados.
- `src/pages/catalog/_components/checkoutBag.ts`: conserva identidade, quantidades, configurações e preço esperado na conversão de itens. Sem mudança nessa fonte.

## Limites

Somente os controles de quantidade de produtos recebem o ajuste; ícones de adicionar pedido, pagamento, mesa ou outros módulos não são quantificadores. Campos de peso mantêm teclado decimal e precisão sem novos sinais. Catálogo público continua incluindo na própria sacola, e os fluxos de envio/finalização financeira permanecem inalterados. Preview isolado, sem gravar atendimentos reais. Sem staging, commit ou push.
