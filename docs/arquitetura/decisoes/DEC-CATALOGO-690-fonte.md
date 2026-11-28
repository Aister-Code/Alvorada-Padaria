# DEC-CATALOGO-690 — Confirmação de transferência e ordem das fichas

O usuário aprovou a implementação do Visualize nos fluxos elegíveis, a preservação da ficha de Prontos dos prints, o aviso ao tentar conferir um item antes da correção e a atualização do checklist 00.07 e 00.15 e do mobile para o pedido fictício 000007.

- [Visualize aprovado](<C:/Users/aiste/.codex/visualizations/2026/11/27/01a21d6d-ad62-7d61-8130-d618555bf6ee/transferencia-e-ordem-das-fichas.html>)
- [Ficha de Prontos recolhida](<C:/Users/aiste/AppData/Local/Temp/codex-clipboard-9f3d8bad-4f7d-4523-84b5-04f698230d68.jpg>) e [expandida](<C:/Users/aiste/AppData/Local/Temp/codex-clipboard-96b70c35-a32e-41a3-ba86-ff88925fac9d.jpg>)
- [Comportamento do aviso de pendência](DEC-CATALOGO-689-fonte.md) e [checklist da jornada](../jornada-do-pedido/00-mapa-e-checklist.md)

A confirmação da mudança factual de etapa aparece para o operador que a executou, em verde, centralizada, com fundo escurecido e OK e X. Fecha após seis segundos de leitura, pausando ao interagir pelo teclado. A abertura automática do destino exige contagem real zero na origem e acesso ao destino. A confirmação ocupa um único lugar, sem faixa transitória no topo, sem promover, abrir ou duplicar a ficha.

Nas filas elegíveis, propor a ordem de chegada, por número e nas entregas pela distância à loja quando os pontos factuais estiverem disponíveis. Manter os prazos de Encomendas agendadas e os agrupamentos por saída no Acerto. Carregar mais aparece depois da última ficha exibida quando houver continuação.

O usuário autorizou consultar o mapa para configurar a Matriz na Av. Marechal Rondon, 4961, esquina com a Av. 05 de Setembro, em Alvorada d’Oeste (RO). Para ordenar por proximidade, o ponto de referência é o centro das quatro interseções viárias mapeadas no encontro da BR-429 e da Avenida 5 de Setembro, com latitude −11,3481578 e longitude −62,2877409. A configuração por unidade fica no ambiente do Convex em `ORDER_QUEUE_STORE_POINTS`. A distância é em linha reta e usa as coordenadas aprovadas do destino. Fichas sem coordenadas ficam no fim, em ordem de chegada. [Mapa do cruzamento](https://www.openstreetmap.org/?mlat=-11.3481578&mlon=-62.2877409#map=19/-11.3481578/-62.2877409).

Recebidos e Em preparo intercalam fichas do Catálogo e do PDV pela mesma ordem antes de paginar. A consulta de recebidos em Atendimento usa os mesmos critérios para as fichas do Catálogo. Presencial aplica o padrão nas listas de Balcão e Mesas. Encomendas aplica o padrão nas filas por etapa elegíveis e mantém o prazo em Agendadas e na visão geral. O acesso às filas continua sujeito ao perfil e à unidade.

Se a correção ainda impedir a conferência, capturar a tentativa de marcar o quadradinho e exibir o aviso de pendência já aprovado. OK e X abrem a correção elegível ou informam seu responsável, preservando bloqueios e permissões.
