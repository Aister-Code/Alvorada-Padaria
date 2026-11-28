# DEC-319 — Elegíveis e validação

| Nº | Correção | Elegíveis | D | N |
|---|---|---|---|---|
| 1 | Cabeçalho e Ajuda | Sacola, dados, pagamento, revisão, envio, confirmação, Meus pedidos; produto/pizza (novo e edição) | Verificado | Verificado |
| 2 | Inclusão | Pizza simples, dois sabores e resumo; lanches, padaria, bebidas, porções, caldos, conveniência; un, pct e kg; editor operacional compartilhado | Verificado | Verificado |
| 3 | Sacola | Sacola pública e revisão presencial equivalente | Verificado | Verificado |
| 4 | Campos | Nome, celular, entrega/retirada, endereço e edição de endereço; identificação compartilhada | Verificado | Verificado |
| 5 | Pagamento | Crédito, débito, Pix, dinheiro, troco; entrega e retirada | Verificado | Verificado |
| 6 | Revisão | Produtos simples/personalizados, composição/metades, edição de dados/pagamento | Verificado | Verificado |
| 7 | Envio e resultado | Enviando, confirmado, falha, recuperação/idempotência e acompanhamento existente | Verificado | Verificado |
| 8 | Propagação | Cabeçalho OperationalPageHeader (atendimento, conferência, entregas, caixa, produção e telas administrativas consumidoras); produtos presenciais e Meus pedidos | Componente verificado | Componente verificado |

A lista refere-se a componentes e fluxos equivalentes. Decisões usadas: DEC-CATALOGO-319, DEC-CATALOGO-317 e DEC-CATALOGO-318.

## Resultados por correção

1. Cabeçalho único, voltar compacto com espaço para o título e Ajuda de 44 px. Nas fichas novas, Ajuda acompanha o fechar da imagem. Na edição, fica à direita do título. As etapas usam voltar sequencial; o envio bloqueia a navegação enquanto está em processamento.
2. Incluir e preço compartilham um CTA de altura adaptável, separado da quantidade e da Ajuda. O controle comum cobre un, pct e kg. Em 320 px com AA, o preço não transborda e os tamanhos de pizza aparecem em uma coluna; a partir de 350 px, continuam em três colunas. SelectionSquare permanece a fonte do marcador.
3. Sacola exibe título, itens, total destacado e Continuar. O valor da sacola presencial usa a mesma escala destacada. A revisão presencial exibe Revisar pedido e protocolo em linhas separadas.
4. Seus dados é o título estável, inclusive durante o endereço. Campos opcionais são identificados; nome, celular, endereço, número e bairro recebem erros inline ao sair de um campo vazio, mantendo aria-required/aria-invalid e Sem número. A confirmação verde central de três segundos foi preservada.
5. Pagamento exibe Na entrega ou No balcão, métodos, subtotal, entrega e total. Revisar pedido explica a próxima etapa; não há instrução textual nem pulsação adicional do CTA. Dinheiro/troco e projeção de entrega foram mantidos.
6. Revisar pedido mantém dados e pagamento editáveis, recolhe inicialmente a composição dos itens e destaca total e Enviar pedido. Conflitos de produto continuam expandindo os detalhes relevantes.
7. Durante a requisição, o conteúdo apresenta Enviando seu pedido… sem confirmação prematura. Após resposta confirmada, exibe check verde, Pedido enviado!, protocolo, entrega, pagamento e total. Ver detalhes do pedido revela o resumo completo; Acompanhar pedido abre o pedido correspondente no acompanhamento existente. Cada novo protocolo começa novamente com os detalhes recolhidos, mesmo se o cliente expandiu o pedido anterior.
8. ProductSheet, PizzaBuilder, controles de quantidade, contato e cabeçalho comum propagam o padrão. OperationalPageHeader também é consumido por atendimento/WhatsApp, conferência, despacho/entregas, produção, fila financeira, caixa, venda presencial, estoque, clientes, lista de preços, Central Administrativa e usuários. O componente comum foi renderizado e conferido em ambos os temas; cada jornada interna autenticada não foi repetida visualmente.

## Evidências e validações

Artefatos desta tarefa: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa319.

- Prévia real do catálogo: pizza-day.png, pizza-night.png e pizza-day-320-AA.png/pizza-night-320-AA.png. Em 320 px AA, o CTA tem scrollWidth igual a clientWidth (160 px), sem corte.
- Estados reais renderizados em teste isolado com backend em memória: dados, endereço, pagamento, revisão, enviando, confirmação e acompanhamento; capturas day/night. Dados, endereço, pagamento, revisão, envio e confirmação ocupam o viewport de 390 × 844 desde o topo, sem overflow horizontal. O acompanhamento foi capturado após terminar a saída da confirmação.
- Sacola, ProductSheet com un/pct/kg e cabeçalho operacional foram renderizados em prévia isolada e capturados nos dois temas em 320 × 844, sem overflow horizontal. Os produtos un/pct/kg nessa fixture são dados ilustrativos para verificar o controle comum; não alteram o cadastro real. A fixture não cria pedidos reais nem acessa o WhatsApp.
- 224 testes únicos em nove arquivos passaram: checkout, customerContext, customerContact, contratos de página e pizza, feedback de dados salvos, barra de ação, submissão e pagamento. Os dois arquivos de contratos (122 testes) foram reexecutados após atualizar as expectativas do layout aprovado.
- Na rodada final de contexto, houve um timeout de carregamento do histórico durante a compilação concorrente (24/25 passaram). A reexecução isolada do histórico e do caso de duas compras passou (2/2), sem alterar a lógica do histórico. O segundo pedido foi conferido com detalhes recolhidos após expandir o primeiro.
- Duas verificações de prévia isolada passaram: compra completa com envio retido e acompanhamento; superfícies compartilhadas (sacola/un/pct/kg/cabeçalho).
- Build e lint concluídos. O build mantém o aviso preexistente de bundle acima de 1000 kB.
- npm run guard:all passou: contrato e decisões ativos, escopo, arquivos protegidos, staging vazio, copy e marcador canônico verificados. Linha de base da árvore existente preservada; sem staging, commit ou push.

## Limites da verificação

As capturas isoladas usam o DOM dos componentes reais e o CSS compilado, com alternância de tokens de dia/noite. Não equivalem a uma venda feita no ambiente operacional. A verificação individual de cada categoria foi feita pela ligação aos componentes compartilhados e pelos contratos; as fotos, cadastros, cálculos, permissões e o backend não receberam alterações nesta tarefa.
