# Validacao — DEC-CATALOGO-349

Data local: 14/10/2026. Contrato: atualizacao-expansivel-capsula-fila-349.

## Decisoes e implementacao

Aplicada DEC-CATALOGO-349, aprovada pelo usuario com "excelente, implemetne" apos a proposta de dois ajustes. Fonte: DEC-CATALOGO-349-fonte.md. Conservadas DEC-CATALOGO-348, DEC-CATALOGO-347, DEC-CATALOGO-346, DEC-CATALOGO-345, DEC-CATALOGO-344, DEC-CATALOGO-343, DEC-CATALOGO-341, DEC-CATALOGO-329 e DEC-CATALOGO-334.

1. Atualizacao individual: InlineOrderSection oferece slots canonicos opcionais headerDetails, titleContent e chevronOnly. O titulo fica na primeira linha, com o chevron independente a direita; autor e data/hora registrados continuam montados abaixo. Detalhes apenas ao abrir, com destaque suave dia/noite existente. Defaults das demais secoes, quantidade na segunda linha, controles independentes e abertura preguicosa foram preservados. OrderChangeHistoryRecord reutiliza esse componente e elimina a linha redundante Ver alteracao. Titulos de pendencia, recusa e cancelamento continuam factuais; a leitura administrativa integral permanece o default. Itens, configuracoes, observacoes, motivos existentes e fatos distintos de solicitacao/decisao ficam disponiveis nos detalhes. Comparacao de valores aparece somente quando o total mudou.

2. Fila ativa: OperationalQueueBadge e a fonte unica da capsula. Dia: fundo pessego #f7c6a8 e texto #27251f; noite: fundo terracota #9c452d e texto #fff1e8. Nome em negrito e contagem factual completa quando fornecida, sem fabricar zero, truncar ou adicionar interacao propria. OperationalQueuePicker reutiliza o componente abaixo do titulo e conserva descricoes acessiveis, selecao, foco, chat e aviso de atualizacoes. Consumidores compartilhados: Delivery/Todos, Balcao/Mesas e Entregas (pagina e painel). OperationalPageHeader recebeu apenas um subtitulo opcional.

Demais cabecalhos elegiveis reutilizam o mesmo componente: Producao mostra o posto realmente selecionado; Separacao e conferencia mostra a visao Pedidos/Cestinhas existente; OrderConferenceBoard destaca Fila/Historico na faixa local; BasketQueue destaca Pendentes/Recebidas abaixo do seu titulo; FinanceQueue destaca a etapa existente no proprio titulo, preservando a ocultacao quando embutido em uma fila pai. Esses quatro leitores nao recebem contagens inferidas. Cabecalhos estaticos e o titulo externo Caixa nao receberam uma segunda capsula repetida.

## Integracao do historico

O reader interno OperatorOrderHistoryEvents conserva uma consulta existente de changes.detail por historico. O dataset e transmitido aos eventos paginados e associado somente por event.key/change._id, com state approved e decided registrados. Cada alteracao correspondente recebe detalhes na posicao do seu evento e conserva autor/hora do evento. Nao ha associacao por nome, tempo ou valor.

Eventos sem snapshot, inclusive os anteriores aos ultimos cem registros retornados por changes.detail, continuam suas linhas factuais. A paginacao de operatorTimeline continua intacta: em pedidos aceitos, os eventos de alteracao da pagina terminal aparecem ao usar Carregar mais. Nenhum evento foi filtrado pelo limite cem. Registros pending, rejected e approved sem decided permanecem suplementares, uma vez, com acoes pendentes fora do expansor. O reader isolado nos demais setores preserva todos os registros retornados.

Os handlers de decisao, permissao e replay permanecem iguais. O cliente publico nao monta o reader privado; CustomerTrackingProgress, CustomerAdjustment, recibo e resumo financeiro permanecem iguais a copia anterior. Nenhuma alteracao de backend, schema, preco, configuracao de produto ou pedido real.

## Validacoes

- Vitest direcionado: 253 casos aprovados, zero falhas. Cabecalhos compartilhados 51; demais setores 81; expansores/historico/menu 83; acompanhamento integrado 38.
- Casos de nome/contador completos, zero factual versus carregamento/ausencia de contagem, temas dia/noite e escalas existentes, seletor mobile/desktop, alerta e foco preservados.
- Casos de expansao individual no titulo, autor/hora sempre visiveis, acesso aos detalhes e controles, default administrativo, autorizacao e retry com o mesmo identificador.
- Integracao com registro unico por ID, ultima pagina, registros pendentes/recusados, dados indisponiveis, evento fora dos ultimos cem e mesmo autor/horario sem associacao indevida. Cliente publico nao consulta changes.detail ou operatorTimeline.
- TypeScript e build: codigo zero. O build manteve o aviso de tamanho do bundle; nao foi introduzida mudanca de empacotamento fora do escopo.
- ESLint, Prettier e npm run guard:all: codigo zero. Todos os guards confirmaram contrato/decisoes ativos, copia permitida, escopo valido, arquivos protegidos intactos, staging vazio, fonte do catalogo e primitivo canonico. Resultados em qa349/run-status.json e logs correspondentes.
- Revisoes independentes de fonte verificaram os quatro leitores adicionais e a integracao do historico. Auditoria qa349/audit-final.json: 1436 entradas protegidas da linha de base preservadas, incluindo 177 de backend; nenhuma alteracao fora do escopo ou arquivo em staging. Onze funcoes de editor, administracao e cliente publico permanecem identicas a copia anterior.
- Durante QA, um teste novo usava seletor generico header, que encontrava o cabecalho interno de um item: foi delimitado ao cabecalho da pagina. Uma fixture nova de finanças passou a explicitar mode delivery para atender ao tipo do contexto dispatch. Nenhuma dessas correcoes mudou runtime.

## Evidencias e limites

Evidencias em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa349: source-before.json, before-source/, before-current-task.yaml, before-worktree-baseline.json, shared-tests.json, extras-tests.json, history-tests.json, tracking-tests.json, audit-final.json, run-status.json e logs.

Contrato e linha de base foram registrados antes dos ajustes de codigo, preservando as alteracoes anteriores. A validacao foi por fonte, DOM e testes; nao foi alegada conferencia visual real em celular ou navegador. Sem gravacao no banco, alteracao de pedidos reais, mudanca de permissoes, publicacao HTTPS, staging, commit ou push.
