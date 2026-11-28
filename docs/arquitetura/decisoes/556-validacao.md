# Validação da DEC-CATALOGO-556

Implementação registrada com as DEC-CATALOGO-311, DEC-CATALOGO-276 e DEC-CATALOGO-529 como bases vigentes. A aprovação e o hash da referência Visualize constam na fonte da DEC-CATALOGO-556. O contrato anterior e a linha de base anterior à tarefa foram preservados no diretório de evidências `qa-implementation-556`.

- Prazos configuráveis de dia e noite por unidade. A projeção usa fatos registrados de recebimento, início do preparo, preparo concluído, conferência e saída. Meus pedidos e o rascunho do WhatsApp usam a mesma janela.
- Envio manual via rascunho. O conector oficial tem dois marcos, deduplicação por pedido e marco, consentimento vinculado ao destinatário e suspensão de reenvio automático quando o resultado do provedor é incerto. A ativação e os modelos aprovados da Meta ficam para a configuração posterior. O ambiente de preview segue em modo manual.
- O atalho usa o endereço cadastrado no Google Maps. A ficha do entregador reaproveita os itens, o endereço e o histórico canônicos. A saída informa a pendência e a maquineta fica identificada pelo registro físico do Caixa.
- O resumo gerencial consolida as fontes registradas de venda sem contagem duplicada, respeita o turno que atravessa meia-noite e mostra a lacuna de custo. A margem só é calculada com custo completo.

Na regressão, 244 casos passaram. Os mesmos 52 casos com falha foram reproduzidos nas duas suítes amplas com as fontes anteriores verificadas por hash e carregadas em memória. A tipagem do código de produção passou. A sequência completa de guards foi executada diretamente com Node porque o executável npm não está disponível neste ambiente.

O Convex local foi atualizado e `https://padaria.local:5173` respondeu pela interface de rede local. A tela de login foi renderizada no Chrome em viewport de 390 px, sem transbordamento horizontal ou exceção de JavaScript. A verificação de login usou um perfil temporário. Nenhuma mensagem de WhatsApp foi enviada nos testes. A branch, o HEAD e o staging foram preservados.

## Complemento da conferência mobile

- Os cartões operacionais de Delivery do catálogo e do PDV oferecem o rascunho de status nas etapas ativas, incluindo Recebidos e Em preparo. O contato e a previsão vêm do pedido e dos prazos da unidade.
- A prévia da rota lista as paradas pendentes do próprio entregador. As saídas registradas aparecem primeiro, seguidas das atribuições pendentes, em ordem cronológica dentro de cada grupo. O mapa abre a próxima parada a partir do endereço cadastrado. A ficha prioriza endereço, complemento e referência, com navegação antes da lista de itens. A conferência e o histórico continuam nos fluxos canônicos.
- Quando há custos faltantes, o painel identifica separadamente os custos já conhecidos. A margem e o custo total dependem de uma fonte de custos reais por venda.
- A consulta de conferência no Convex local encontrou zero períodos de prazo cadastrados e zero maquinetas ativas na Matriz. A tela de login do preview respondeu em HTTPS e renderizou no Chrome de 360 px.
- O Convex local foi sincronizado e a consulta da rota exigiu sessão. Em 360 px, a prévia exibiu duas paradas de teste com referência e link para o destino da primeira. O rascunho manual e o painel de vendas renderizaram com dados de teste. As 11 suítes focadas somaram 82 testes aprovados.
- O painel gerencial compartilha o espaçamento da lista de Pedidos abaixo de Urgente. O estado de erro da consulta aparece dentro do cartão e preserva seu título e o acesso a Prazos de entrega. O filtro Hoje usa o dia da unidade calculado pelo servidor.
