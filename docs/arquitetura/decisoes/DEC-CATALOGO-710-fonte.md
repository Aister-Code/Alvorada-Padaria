# DEC-CATALOGO-710 — Ações do pedido, Prazos por Etapa e Previsão Dinâmica

O usuário aprovou a prévia do pedido 000008 e confirmou a DEC-CATALOGO-710 na conversa. Evidência visual em `dist-ssr/visualize/pedido-000008-acoes-e-andamento.html`.

- Preservar o acesso às ações diretamente na ficha. O menu complementa a ficha, evita repetir controles já disponíveis e oferece Prazos por etapa à gestão. Usar “Venda a prazo / convênio” no acesso comercial, preservando os registros de contratos públicos.
- Em Andamento, exibir entrada, tempo decorrido e previsão quando aplicável. Reutilizar o cálculo por unidade e turno, com aceite, preparo, conferência e deslocamento. Um ajuste de produto prevalece sobre a categoria e o prazo de preparo do turno permanece como fallback.
- No carrinho público da Matriz, a chave gerencial controla a exibição da previsão. O cálculo usa os produtos identificados no Convex e a fila operacional da unidade. Quando houver acréscimo por demanda, informar os minutos extras ao cliente.
- Atualizar o Checklist Vivo, o Guia da Página, a Lista Geral e a Busca. Registrar separadamente os requisitos dos Blocos 3 e 4 para execução após o Lote 2B.

## Complemento aprovado para o pedido 000008

A revisão do print do menu publicado no commit `617846f` confirmou o ajuste final. Mostrar a hora de entrada e o tempo decorrido já na linha de Andamento, inclusive em Recebidos, e acrescentar a faixa prevista quando configurada. Usar um único acesso ao detalhe quando o relógio da ficha já abre Andamento.

Em Ações do pedido, ocultar Editar pedido, Pagamento e Alterar entrega quando o mesmo comando estiver disponível na ficha. Mostrar Retornar etapa apenas com destino anterior válido e preservar Prazos por etapa, as ações de problema e cancelamento e as ações de cliente conforme as permissões vigentes.

## Abertura de Prazos por etapa e Venda a prazo

Na revisão do commit `e0900a9`, o usuário aprovou corrigir os cliques em Prazos por etapa e Venda a prazo / convênio. O atalho de Prazos em Ações do pedido e o resultado correspondente da Busca abrem diretamente o formulário da unidade para gestão autorizada.

Se o servidor ainda devolver somente a versão e as faixas de prazo, use os campos disponíveis e informe que os ajustes por produto, categoria e aceite exigem a atualização do servidor.

Ao tocar em Venda a prazo / convênio numa ficha sem cliente vinculado, exibir a seleção ou o cadastro de um cliente. Abrir as condições somente após confirmar o vínculo. O servidor continua validando o acesso à unidade e a ação financeira.

Na revisão após `54f053e`, os grupos Pedido, Cliente e Outras ações começam recolhidos nos menus do pedido. Os resumos diretos e o acesso pela linha de Entrada continuam visíveis quando disponíveis.
