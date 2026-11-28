# DEC-CATALOGO-427 — Linhas da Lista e conversas nos setores recolhidos

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “as linhas da lista tbm podem ficar padrao da grade, obs onde esta o simbolo das mensagens que nao esta mais aparecendo nem na grade nem na lista retraidas?”

Referências: contorno aprovado em DEC-CATALOGO-426-fonte.md e captura C:/Users/aiste/AppData/Local/Temp/codex-clipboard-cf0ee562-17b3-4b61-9a31-021ef4030e38.jpg. DEC-CATALOGO-337-fonte.md registra o balão de conversas antes do chevron; DEC-CATALOGO-423-fonte.md conserva as conversas canônicas por etapa. O código local atual é a evidência da falha: ManagerSectorCard contém apenas um ponto condicional conversationPending, e ManagerSummary/EncomendaSummary só montam os atalhos dentro do conteúdo expandido.

## Reparação autorizada

- Aplicar às divisórias entre setores na Lista a espessura de 1,5 px e os mesmos tons da Grade (#d9d1c4 no dia e --catalog-control-border à noite). A Lista mantém somente linhas entre setores, sem criar caixas externas.
- Centralizar o tom da borda no ManagerSectorCard canônico, usado também pelas divisórias. Preservar o contorno existente da Grade e os componentes compartilhados do catálogo.
- Restaurar o balão funcional no cabeçalho dos setores com pedidos, antes do chevron, nos dois formatos e temas. Reutilizar OperationalStageConversations e sua autorização atual. O ícone abre o diretório autorizado do setor sem expandir/recolher o cartão nem navegar à fila; os atalhos por etapa continuam disponíveis na expansão.
- Seleções já suportadas pelo servidor: Delivery = catalog/all; Balcão = presencial/balcao com section balcao; Mesas = presencial/mesa com section mesa; Encomendas = encomendas/all. Não adicionar chat artificial às pendências administrativas. Disponibilidade e sinalização vêm do snapshot de chat autorizado já consultado. O ponto indica conversa ativa/pendente, sem reinterpretá-lo como contador de não lidas.
- Conservar título como botão expansor, controles irmãos sem button aninhado, alvos de 44 px, rótulos acessíveis e status de conversa. Na Grade recolhida, reservar a primeira linha aos ícones de setor, mensagens e chevron; manter nome e total juntos na linha seguinte para caber também em 320 px. Sem reduzir o alvo de mensagens para encaixar mais controles.
- Preservar credencial, unidade, limites, filtros do servidor, nomes/contextos independentes, paginação, histórico, fluxos, autenticação e dados reais. Nenhum novo endpoint, permissão, envio de mensagem ou alteração de backend. O mecanismo vigente é o chat nativo do ERP; não recuperar integrações antigas de WhatsApp descritas em fontes históricas.

## Verificação

Capturar baseline antes das edições. Testar acesso recolhido em Grade/Lista, contexto exato, clique independente da expansão/navegação, aviso factual e ausência sem contexto autorizado. Reexecutar regressões canônicas de diretório, Encomendas e resumo; verificar marcação sem botões aninhados e geometria móvel dia/noite. Fixture isolado com respostas ilustrativas, sem credencial/sessão real. Executar lint, build e npm run guard:all e comparar escopo. Sem staging, commit ou push.
