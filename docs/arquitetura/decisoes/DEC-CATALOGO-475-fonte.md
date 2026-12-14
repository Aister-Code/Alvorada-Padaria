# DEC-CATALOGO-475 — cabeçalho compacto do Balcão

Pedido humano: “a impressora pode ir por menu tres listras tbm. o pago precisa de um destaque mais evidente. o nome do cliente em uma linha apenas, sempre ajustavel. nu8mero do pedido e hora na mesma linha. consumo no local nao precisa estar escrito, creio que pago e o status entregue tbm devem estar na mesma linha. como vc considera essas alteracaoes mantendo o layout da tela?”

Proposta apresentada: impressão no menu único do próprio pedido; cliente em uma linha com ajuste proporcional respeitando legibilidade e reticências acessíveis quando necessário; número e horário com divisória vertical, preservando data de pedidos antigos; retirar Consumo no local desta ficha do Balcão; Entregue e Pago juntos, Pago em selo verde com fundo sutil e contraste dia/noite, pendências em âmbar. Itens, total, ação principal e Histórico conservam seu layout.

Aprovação humana: “implemente e ao final atualize o atalho mobile para que eu veja”.

## Limites e referências

- Aplicar à apresentação limpa de Balcão. Preservar Mesas, rascunhos, outras filas e fontes factuais. A grade/lista e suas miniaturas conservam o comportamento responsivo canônico e a legibilidade, sem forçar fontes minúsculas. A ficha aberta usa nome em uma linha, identificação em uma linha e status financeiro/operacional agrupados.
- Reutilizar ProductionPrintControl presentation=menu no menu do pedido, com a mesma elegibilidade, unidade, ator, preparo, intenção idempotente e autorização. Preservar impressão de históricos elegíveis sem acrescentar ações comerciais em leitura. Não criar outro menu nem executar impressão ao abrir o menu.
- Reutilizar o cabeçalho canônico, com fonte limitada entre título e leitura configurados. Nomes que não couberem no piso legível terão reticências e acesso ao texto completo por controle e diálogo canônicos, inclusive por toque/teclado. Manter o texto integral acessível; não alterar cadastros.
- Identificação permanece factual, com protocolo e horário, data de outro dia e ano de pedidos antigos conforme OperationalOrderTime. Não inventar horário/data e não alterar os dados. Miniaturas muito estreitas preservam a leitura responsiva existente.
- Remover apenas Consumo no local da linha principal da ficha limpa do Balcão; preservar a informação nos detalhes e demais contextos. Retirada, identificação de mesa e destinos relevantes não são descartados.
- Criar um único selo financeiro compartilhado para os indicadores atuais de CounterOrderPayment. Verde com check em Pago; âmbar para saldo pendente, problema e devolução. Manter critérios de recebimento factual, coerência das consultas, saldo, pendências, histórico legado e copy existentes. Não inferir quitação a partir de forma escolhida ou valor zero.
- Status e selo ocupam o mesmo grupo de linha da ficha, com quebra responsiva somente quando o conteúdo exigir legibilidade. O diálogo financeiro continua montado uma única vez. Pago/Entregue permanecem independentes e os fluxos de DEC474 intactos.
- Preservar alturas, escala de leitura, cores semânticas dia/noite, controles e foco existentes. Cores de feedback semântico existentes e forma de selo do OperationalQueueBadge são referências locais verificáveis.
- Atualizar e verificar a aplicação no endereço habitual https://padaria.local:5173/ e o manifesto operacional start_url=/; o worker operacional não faz cache de telas. Não alterar o destino do atalho para demonstração, credenciais, backend ou segurança. Sem acesso remoto ao celular; validar a disponibilidade em rede e indicar recarregar/reabrir o aplicativo se necessário.

Fontes: aprovação nesta conversa; 474-validacao.md e capturas de qa-retirada-474; OrderSummaryCard/OperationalOrderHeading; CounterOrderPayment; OrderActionsMenu; ProductionPrintControl; presencial/page.tsx; OperationalQueueBadge; ui/sonner.tsx; public/operational.webmanifest; public/operational-sw.js. Sem staging, commit ou push.
