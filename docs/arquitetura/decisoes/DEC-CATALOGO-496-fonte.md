# DEC-CATALOGO-496 — Sequência de leitura das duas metades

## Solicitação e evidência

Em 29/10/2026 o usuário pediu: “a primeira metade deve estar no inicio da frase, assim como a segunda, abaixo das adicoes, observacoes e etc. pra manter uma sequencia de comeco meio e fim de cada parte do item.” O screenshot C:/Users/aiste/AppData/Local/Temp/codex-clipboard-5e7cfc41-570e-4e7b-b266-187941a30db6.jpg mostra observação e os contextos 1ª metade e 2ª metade concatenados no mesmo parágrafo, com 2ª metade no meio de uma linha. É instrução direta para ajustar essa apresentação. Nesta resposta foi informado que os dados gerais vêm primeiro e cada metade começa em nova linha, mantendo seus detalhes.

## Fontes locais

OrderItemDetailText.tsx valida parts contra a nota e apresenta todos os componentes com separador de ponto médio. Os contextos são metadados estruturados OrderItemNotePart, gerados por orderItemSectionPresentation.ts sem alterar o dado editável. presencialSaleLine.ts, OrderChanges.tsx e TablesPanel.tsx montam esses metadados para OperationalSaleReceipt. Esse recibo é usado no PDV/Carrinho, na edição de pedidos, em Mesas, nas fichas compactas de OrderItemsPreview e nas versões históricas de NativeCancelledOrderItems. As fichas são reaproveitadas pelas filas operacionais conforme dados/permissões existentes. OrderItemCard já possui seções e títulos individuais de metade; não precisa de nova variante. OrderItemSectionText preserva numeral/palavra na mesma linha segundo DEC492; DEC487/486 preservam ênfase dos rótulos, escolhas por contexto e segurança de notas livres.

## Implementação autorizada

No renderizador canônico da nota compacta, quando os metadados correspondem exatamente à nota e contêm metades estruturadas: apresentar informações gerais do item antes das metades; agrupar os detalhes da mesma metade/contexto; começar 1ª metade e 2ª metade (ou os equivalentes Metade 1/2) em linha própria, na sequência numérica, conservando o sabor no início e suas retiradas/adicionais juntos. O contexto comum aparece uma vez por bloco, seguido dos rótulos e valores correspondentes. Manter 1ª/2ª em numeral, sem quebra interna de número/palavra. Alterar somente a organização visual e os separadores de bloco; sem fonte/cor/margem/ícone/controle ou divisória novos, preservando o destaque dos rótulos e o tamanho atual.

Essa separação em linhas substitui, exclusivamente para os blocos estruturados de metade nas notas compactas, a restrição antiga de não acrescentar linha das DEC492/487. Demais estilos/regras dessas decisões permanecem. Não ordenar ou inferir texto digitado livremente; ausência ou divergência de metadados mantém a string literal. Não mudar note, noteParts, personalizações, cadastro, posição dos itens, quantidade, preço/subtotal/total, edição, histórico, status, pagamento, contadores ou autorização. Não agrupar valores iguais de metades diferentes.

## Verificação

Testar dados gerais e metades em blocos e ordem próprios, agrupamento de retiradas/adicionais por contexto, mesmas escolhas em ambas as metades, numerais inseparáveis, nota livre/metadata divergente, cenário sem metades, e edição recebendo a nota original intacta. Conferir no mobile/desktop em dia/noite com funções reais em memória, sem cadastrar opções novas. Executar tipos, lint/formato afetados e npm run guard:all. Sem alteração de backend/schema/índices ou dados comerciais reais; sem staging, commit ou push.
