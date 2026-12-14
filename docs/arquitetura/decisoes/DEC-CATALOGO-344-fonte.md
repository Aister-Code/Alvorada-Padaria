# DEC-CATALOGO-344 — Impressao anterior ao aceite, conversa unica e ferramentas do pedido

Status: approved_later. Data da aprovacao: 13/10/2026.

## Fonte verificavel e aprovacao

Na conversa desta tarefa, o usuario pediu: "precisa implementar o icone da impressora antes do aceite, ao lado da conversa - antes dela"; perguntou pelos dois icones de conversa; pediu adicionar produto e editar item ao lado do chevron de Pedido; e pediu seletor de filas mais intuitivo na extrema direita. A proposta imediatamente anterior enumerou quatro itens: impressao anterior ao aceite com "Aguardando aceite" e historico factual, um chat da fila e caixa geral no menu, adicionar/editar como irmaos do expansor, e icone de lista com filtro na extremidade com PDV antes das acoes. Listou Delivery/retirada/Todos, Balcao/Mesas registrados, e consumidores internos respeitando edicao comercial existente.
A aprovacao explicita foi: "aprovado, implemente os quatro ajustes em todos os elegiveis, no modo dia e noite, comunicando cada etapa concluida e mantendo as autorizacoes que jah temos."

Esta aprovacao autoriza registrar DEC-CATALOGO-344, contrato e linha de base, implementar e validar os quatro itens e ativar somente o preview local com copias verificadas. Nao autoriza operacoes comerciais reais, instalacao de driver, publicacao HTTPS, novos privilegios, commit ou push.

## Quatro ajustes aprovados

1. Impressora antes da conversa desde Recebidos de Delivery/retirada/Todos e pedidos presenciais ja registrados antes do primeiro envio. Ficha 80mm factual com "Aguardando aceite" no catalogo ou "Aguardando envio" no presencial. Impressao nunca aceita, inicia, envia, cria conferencia ou numera cestinhas automaticamente. Etapas aceitas/enviadas continuam usando a ficha e gates atuais. Nova emissao preliminar precisa registro proprio ligado ao pedido/unidade/autor/revisao/snapshot imutavel; nao fabricar conferencia. Servidor reutiliza autorizacao canonica, identifica estado atual, valida fingerprint/revisao, rejeita cancelados/rascunhos sem pedido, e replay idempotente recupera a mesma emissao. Historico une eventos novos e legados sem duplicar nem confirmar impressao fisica; consultar nao escreve ou imprime. Pedidos mistos apos envio conservam a impressao operacional atual, sem comportamento novo.

2. Retirar somente o atalho global repetido nos cabecalhos Delivery, Presencial/Balcao/Mesas e Entregas (pagina e painel independente). Manter chat da fila com nomes e alertas, chat por cliente em cada card e acesso global Conversas em StaffActions. Producao, Conferencia, Cestinhas e Financeiro ja tem um chat de etapa e nao recebem outro ou perdem o existente. Chat continua nativo ERP, sem WhatsApp externo/API.

3. Na linha Pedido/protocolo/quantidade, icones +, lapis e chevron como controles irmaos independentes com a area de toque canonica. + abre inclusao existente; lapis abre ficha unica ou seletor atual de multiplos itens. Nao inserir botoes dentro de outro botao, nem alterar dados ao abrir. Usar mesmo editor e autorizacao comercial existente; manter salvamento atomicamente autorizado e solicitacoes posteriores da DEC343. Remover repeticao de Editar pedido do menu quando os atalhos estao presentes, preservando cancelamento total/historico/retorno. Elegiveis concretos: Delivery/Todos, Balcao/Mesas, Entregas, Financeiro/Caixa canonico e Producao/Separacao onde o menu existente autoriza; Conferencia com commercialActions=false, Cestinhas e Caixa legado nao ganham novos acessos comerciais.

4. OperationalQueuePicker com ListFilter na extrema direita, nome acessivel Filas, titulo/etapa/contagem preservados, sinal laranja de novidades. Ordem back/titulo/PDV existente quando houver/chat da etapa/seletor. Mobile usa superficie atual; desktop popover atual; foco e fechamento preservados. Consumidores Delivery, Presencial/Balcao/Mesas e Entregas/painel independente, dia/noite/fontes P/M/G, margens e primitivas atuais.

## Fontes locais

- src/pages/dashboard/_components/WhatsAppAuthorizedAction.tsx:22 abre caixa global nativa navigate("whatsapp").
- src/pages/dashboard/_components/StaffActions.tsx:156 mantem Conversas na navegacao.
- OperationalQueuePicker.tsx:185/242 contem titulo, chat da fila e chevron, com acoes externas depois.
- InlineOrderSection.tsx:36 tem expansor unico; controles precisam ser irmaos.
- OrderActionsMenu.tsx:84 e OrderChanges.tsx:137 centralizam edicao/autorizacoes e inclusao.
- convex/operations/fulfillment.ts:99/487 exige acceptedOrderId e conferencia; schema.ts exige conferenceId nos eventos atuais. Nova emissao previa nao pode reutilizar conferencias falsas.
- DEC-CATALOGO-343-fonte.md mantem fatos, historico, edicao direta autorizada e autorizacoes posteriores; DEC341 mantem ficha80mm; DEC338 mantem chat ERP.

Esta decisao posterior substitui somente a restricao de disponibilidade da impressora anterior ao aceite e as posicoes dos controles expressamente aprovadas. Outras regras/variantes das decisoes anteriores continuam em vigor. Schema sera apenas ampliado para emissao preliminar, sem remover tabelas/indices nem migrar pedidos reais.

Validar autorizacao/unidade/cancelamento/concorrencia/replay/fingerprint, snapshot e historico antes/depois do aceite, nenhuma progressao comercial no clique, atalhos independentes e conservacao dos modos dia/noite. Executar tipos/build/lint pertinentes e npm run guard:all. Preservar dirty baseline, usuarios/PINs/chat/env/config/gerados e banco/armazenamento na ativacao local.
