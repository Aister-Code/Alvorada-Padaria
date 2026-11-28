# DEC-CATALOGO-492 — Número e palavra metade inseparáveis

## Fonte e autorização

Em 29/10/2026 o usuário pediu: “organizar mlehor a disposicao da primeira metade e segunda metade, para que o 1 e 2 fiquem na mesma linha da palavra metade, isso facilita a leitura. verificar onde mais tem elegiveis e ajustar, mas mantendo as configuracoes demais.” O print C:/Users/aiste/AppData/Local/Temp/codex-clipboard-72f9fe4e-7acf-4df9-89af-6990b8a3ade1.jpg mostra 1ª no fim da linha e metade na linha seguinte na ficha de Balcão. Esta instrução autoriza ajustar a quebra dos rótulos existentes, sem redesenhar a ficha.

Fontes locais: OrderItemDetailText.tsx apresenta contextos estruturados nas notas compactas de OperationalSaleReceipt.tsx; OrderItemCard.tsx apresenta títulos de seções e composição original; catalog/page.tsx apresenta as mesmas seções no carrinho expandido; PizzaBuilder.tsx apresenta títulos e resumo das duas metades. A DEC487 define fonte/cor dos rótulos e preservação de notas livres. bagReviewUtils.ts, checkoutBag.ts, presencial/page.tsx e OrderItemsPreview.tsx já geram esses contextos, sem necessidade de mudar dados.

## Implementação autorizada

Reusar um único renderizador canônico no módulo OrderItemDetailText.tsx para manter juntos 1ª metade, 2ª metade, Metade 1 e Metade 2 apenas nos campos estruturados de contexto/título. Conservar texto literal e espaços; aplicar white-space nowrap somente ao trecho curto de número e palavra, permitindo que sabor/composição continuem fluindo. Não acrescentar linha, fonte, cor, tamanho, divisória ou espaçamento. Notas livres e fallback de metadados desatualizados permanecem intactos. Reusar nos títulos de seções do card e composição, carrinho expandido e montador/resumo da pizza. Os consumidores compartilhados incluem Balcão, Mesas, PDV, Delivery, Encomendas, Financeiro e histórico quando exibem essas seções.

## Consulta de busca, sem implementação

No mesmo pedido, o usuário perguntou o que sugerimos para buscas como ater/water e pediu enumerar os elegíveis. Esta parte autoriza inspeção e documentação da proposta, não a adoção de um limiar novo. convex/textSearch.ts e seus consumidores ficam protegidos nesta tarefa. A análise deve distinguir distância 2 de ater→Aister e distância 3 de water→Aister, sugerir ordenação e precisão sem aproximar números, listar consumidores verificados e preservar regras de acesso/retorno/etapas. Uma futura implementação exige aprovação da proposta.

## Verificação

Executar testes existentes pertinentes, tipos, lint/formato dos arquivos alterados, guard:all e verificação visual mobile/desk em dia/noite usando a sessão isolada já existente. Conferir que o rótulo ocupa uma única linha, sem alterar texto nem personalizações. Nenhuma alteração de backend, dados reais, busca, rede, staging, commit ou push.
