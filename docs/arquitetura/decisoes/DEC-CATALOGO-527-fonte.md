# DEC-CATALOGO-527 — Delivery, produção por posto e expedição

Fonte humana: conversa local de 01/11/2026. O usuário determinou que a revisão e confirmação final dos itens do Delivery aconteça após o preparo, no momento da entrega ao motoboy, e aprovou a proposta de produção agrupada por posto, corte entre trechos, impressão central e conferência consolidada. A proposta está preservada nas evidências externas `qa-delivery-527/proposta-aprovada.html` da conversa.

Correções aprovadas literalmente: “apenas inverta o destaque entre pedido e cliente, pq aqui no interior o nome do cliente é mais utilizdo q o proprio codigo do pedido”; “creio que nao seja necesasrio imprimir [lote]”; “coloque destaque hierarquico nas retiradas, adicionais e observacoes”; “implemente tudo que aprovamos e faça o check list”; “use todos os parametros do balcao que jah aprovamos e que sejam comuns”. Em seguida: “o tamanho da fonte do impresso precisa ser grande, dos itens a serem feitos, pois normalmente sao escritos atualmente a caneta, letra de forma. ajuste para que seja bem legivel e nao perca as caracteristicas de organizacao”.

Autorização explícita dos controles: “Autorizar contrato e baseline da DEC527”. Contrato e baseline DEC526 e manifesto da árvore suja anterior preservados fora do repositório em `qa-delivery-527`, sem staging, commit ou push.

Complemento de escopo autorizado nesta mesma conversa: “Autorizar somente pedidos.ts”, em resposta à inclusão exclusiva de `convex/venda/pedidos.ts` para registrar o envio do Delivery nativo aos postos. A ampliação preservou todos os hashes de entradas, HEAD e instante da captura original; somente o hash do contrato, sua lista protegida e a integridade dos metadados foram atualizados. As versões anteriores desses controles estão nas evidências.

## Escopo aprovado

- Recebidos → Enviar para preparo, validando versão, disponibilidade e acesso já existentes; a conferência final acontece quando os itens de preparo e separação estão concluídos, antes de Liberar para entrega. Entrega ao cliente continua sendo um fato posterior, independente do recebimento financeiro.
- Compartilhar o padrão canônico do Balcão nos elementos comuns: nome e metadados, atendente, menu único, expansão pelo topo, itens em linhas, personalizações, ações lado a lado, histórico e pagamento em tela própria. Preservar endereço, entregador, conferência, controle de versões, modo dia/noite e escala.
- Ficha térmica por posto usa classificação explícita existente: Tradicionais, Artesanais, Pizzas, Montador e Separação, nesta ordem, apenas grupos não vazios. Nunca inferir setor pelo nome do produto.
- Cliente no primeiro destaque do cabeçalho, número do pedido secundário. Repetir cliente, pedido, setor, horário, parte e revisão em cada trecho. Nome/ID do preparador somente se houver atribuição factual; equipe do posto como alternativa. Não imprimir lote técnico.
- Quantidade e produto de produção em caixa alta, negrito, 18 pt; nome do cliente em 16 pt; sabores em 16 pt; Retiradas, Adicionais e Observação em blocos próprios, rótulo negrito e corpo 14 pt. Outros dados operacionais em 11 pt. Papel 80 mm, largura útil 72 mm, sem truncar nomes nem opções. Corte entre postos, nunca no meio de uma personalização.
- Menu Imprimir mantém conferência e recibo e acrescenta Produção por posto; mesma fila do caixa para desktop/mobile. Opção gerencial de imprimir produção ao enviar, inicialmente desligada. Imprimir não conclui preparo, conferência, pagamento ou entrega.
- Complementos após alteração identificam o pedido e a revisão, com itens afetados e instrução explícita quando substituem ou cancelam uma ficha anterior. Reimpressões são identificadas. Snapshots, idempotência, falhas e resultado incerto preservam controles da DEC524. Documento de produção não contém dados financeiros.
- Conferência de expedição reúne itens e personalizações por pedido; conferente e entregador mantêm suas permissões. Pagamento parcial, saldo e recibo permanecem independentes. Não liberar pedido ainda em preparo.
- Aplicar ao Delivery nativo e do catálogo e aos controles de impressão equivalentes compartilhados, preservando os demais módulos. Não modificar o catálogo público nem cadastrar opções, produtos, preços, responsáveis ou prazos fictícios.

## Validação e limites

Executar testes de fila, fonte/receita, idempotência, complementos, envio, revisão e permissões; validar mobile/desktop dia/noite e `npm run guard:all`. Sem impressão real nem instalação de driver/serviço nesta tarefa. Margens físicas, alimentação e corte serão homologados na instalação.
