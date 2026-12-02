type Shortcut = "printing" | "catalog" | "team";
type AutomaticProbe = "convex" | "printer" | "pix" | "whatsapp" | "push";
type Item = {
  id: string;
  revision: number;
  title: string;
  instruction: string;
  shortcut?: Shortcut;
  links?: readonly { label: string; href: string }[];
} & ({ kind: "automatic"; probe: AutomaticProbe } | { kind: "manual" } | { kind: "planned" });

type Phase = { title: string; items: readonly Item[] };

export const deploymentCatalog: readonly Phase[] = [
  { title: "Servidor e APIs", items: [
    { id: "convex", revision: 1, kind: "automatic", probe: "convex", title: "Resposta do Convex", instruction: "Confira se esta unidade está aberta no ambiente esperado.", links: [{ label: "Convex", href: "https://dashboard.convex.dev/" }] },
    { id: "access", revision: 1, kind: "manual", title: "Conta técnica e acessos da equipe", instruction: "Valide a conta técnica com MFA ou passkey. Entre com um colaborador de teste e confira os setores que ele pode usar.", shortcut: "team" },
    { id: "public-web", revision: 1, kind: "manual", title: "Publicação e HTTPS", instruction: "Abra o ERP e o catálogo pelo endereço HTTPS final, na loja e pelos dados móveis.", links: [{ label: "Cloudflare Pages", href: "https://dash.cloudflare.com/" }, { label: "Vercel", href: "https://vercel.com/dashboard" }] },
    { id: "pix", revision: 1, kind: "automatic", probe: "pix", title: "Pix online", instruction: "O indicador verifica a configuração. Homologue uma cobrança do início à confirmação antes de ativar.", shortcut: "catalog", links: [{ label: "Portal Sicoob", href: "https://developers.sicoob.com.br/" }] },
    { id: "whatsapp", revision: 1, kind: "automatic", probe: "whatsapp", title: "WhatsApp da jornada", instruction: "Confira se o fluxo e os modelos estão configurados. Teste o recebimento em um telefone autorizado.", shortcut: "catalog", links: [{ label: "Meta para Desenvolvedores", href: "https://developers.facebook.com/apps/" }] },
    { id: "checkout", revision: 1, kind: "manual", title: "Homologar catálogo e recebimentos", instruction: "Teste horário, taxa de entrega, troco e Pix confirmado antes de mandar o catálogo para os clientes.", shortcut: "catalog" },
    { id: "catalog-eta", revision: 5, kind: "manual", title: "Homologar prazos e previsão do Delivery", instruction: "Abra Prazos por etapa pelo pedido e pela Busca com gestão da Matriz. Em Ações do pedido, alterne Pedido pela setinha e toque na linha Entrada nos dois estados. Confira entrada, etapas, tempo decorrido e previsão disponível. Volte às ações e confirme o estado do grupo. Confira também o relógio da ficha, Outras ações e a previsão no carrinho.", shortcut: "catalog" },
    { id: "delivery-order-checklists", revision: 1, kind: "manual", title: "Homologar checklists da ficha no Delivery", instruction: "Nas filas Recebidos, Em preparo, Prontos, Entrega e Acerto, abra Checklists da ficha pelo ícone ao lado dos três pontos. Confira a etapa aberta e o ponto quando houver pendência. Nos temas Claro e Noite, confira a borda e o fundo neutro dos grupos abertos de Checklists e Ações do pedido." },
    { id: "order-credit-link", revision: 1, kind: "manual", title: "Homologar vínculo do cliente na venda a prazo", instruction: "Em um pedido de teste sem cliente, use Ações do pedido, Cliente e Venda a prazo / convênio. Selecione ou cadastre um cliente e confirme que as condições abrem após o vínculo." },
    { id: "online-card", revision: 1, kind: "planned", title: "Cartão online", instruction: "Homologue o gateway e a confirmação de pagamento quando a integração estiver disponível.", shortcut: "catalog" },
  ] },
  { title: "Notebook do Caixa", items: [
    { id: "windows", revision: 1, kind: "manual", title: "Windows, rede e PWA", instruction: "Atualize o navegador, instale o ERP como aplicativo e teste o acesso depois de reiniciar o notebook." },
    { id: "station", revision: 1, kind: "automatic", probe: "printer", title: "Estação Elgin i9", instruction: "O indicador usa o sinal do agente. Confirme a impressão e o corte em um cupom de teste.", shortcut: "printing" },
    { id: "receipt", revision: 1, kind: "manual", title: "Impressão e inicialização", instruction: "Instale o driver e o agente, configure a inicialização do Windows e teste impressão e corte após reiniciar.", shortcut: "printing" },
    { id: "delivery-terminal-return", revision: 5, kind: "manual", title: "Homologar custódia e devolução de maquinetas", instruction: "No celular, confira um cartão por maquineta e o selo à direita mesmo com número de terminal longo. Confira o responsável e o operador com data e hora da retirada. Em devolução pendente, confira pedidos e valores no acordeão aberto e a ação física no cartão. Abra Ver saída no rodapé para conferir o retorno no Acerto. Confirme a devolução e registre nova retirada. Verifique que cada confirmação atualiza apenas seu próprio estado. Em homologação, simule falha na leitura e confira que menu e fila continuam acessíveis." },
    { id: "equipment-workspace", revision: 2, kind: "manual", title: "Homologar Equipamentos do turno", instruction: "Abra o painel pelo Caixa e pela Gestão da Matriz. Confira as abas Maquinetas e Impressoras, o contorno das fichas, setor e portador, conexão da Elgin i9 e fila pendente. Teste a troca gerencial com aviso, a solicitação do Caixa com aceite e o recolhimento com confirmação física." },
    { id: "home-management-cash", revision: 2, kind: "manual", title: "Homologar Início, Gestão e Caixa", instruction: "No celular, confira os cinco cartões operacionais e o rodapé em uma linha. Teste Início, Pedidos e Atenção com operadores. Como Dono e Gerente, abra Gestão pelo quarto atalho e pela Busca, confira os quatro grupos e a visibilidade da Administração Técnica. Abra o fundo de troco no Turno e compare Vendas de hoje por período, unidade e setor com as vendas confirmadas, incluindo um pedido misto." },
    { id: "attention-blocks", revision: 3, kind: "manual", title: "Homologar o Centro de Atenção por blocos", instruction: "Confira os quatro blocos do turno, filtre por unidade e perfil e abra Mensagens e histórico. Confira o atalho de revisões de cadastro, resolva uma tarefa e reatribua uma entrega até o aceite. Valide o alerta de impressão com estação habilitada offline e fila de trabalhos. Durante uma falha de consulta, confirme o acesso a Mensagens e histórico." },
    { id: "product-review-queue", revision: 3, kind: "manual", title: "Homologar a revisão de cadastros na Gestão", instruction: "Abra a fila da Matriz pela Gestão e por Atenção. No celular, confira Falta preencher recolhido. Abra pela seta e tente avançar com campos pendentes. Confira os atalhos, os blocos Preços de venda e Classificação e custo, o botão de foto e o rodapé. Teste indisponibilidade, rascunho, mudança concorrente e avanço após aprovação. Confira que o Caixa não pode alterar o cadastro." },
    { id: "operational-autosave-2b", revision: 1, kind: "manual", title: "Homologar rascunhos de Mesas, Pagamentos e Agenda", instruction: "Reabra o app com um item, pagamento ou compromisso em edição. Verifique o rascunho na mesma unidade e operador, o conflito na Agenda e o reenvio do mesmo pagamento após perder a resposta. Confira a confirmação do servidor e um único recebimento." },
    { id: "table-qr-preparation", revision: 1, kind: "manual", title: "Testar o QR de Mesa até o preparo", instruction: "Envie pelo QR de Mesa e confira a fila de preparo e o aviso imediato na tela. Habilite o WhatsApp e confira um aviso por rodada com consentimento. Confira também o envio sem telefone e o aceite manual do QR de Balcão." },
    { id: "product-unit-cost-sources", revision: 1, kind: "manual", title: "Conferir as fontes de custo por unidade", instruction: "Na revisão e na Lista de Preços, selecione a fonte antes de conferir o custo. Registre entradas com valores diferentes na Matriz e na Filial, selecione Compra e confira o valor de cada unidade. Teste a fonte vazia, o rendimento da ficha, a alteração de setor e a abertura de Editar custo originário." },
    { id: "courier-workspace-tabs", revision: 2, kind: "manual", title: "Verificar Turnos dos entregadores e filtros da Escala", instruction: "No Delivery, confira os cartões Formulário de novo período e Períodos ativos e abra Exceções e acerto e Horários. Na Escala, confira Hoje acima de Filtros e período, que inicia recolhido. Abra a barra, busque por nome ou código e navegue por turno, unidade e período.", shortcut: "team" },
    { id: "local-network", revision: 1, kind: "manual", title: "Acesso na rede da loja", instruction: "Se houver servidor local, valide DNS, HTTPS e certificados nos aparelhos. Confira as regras de rede e mantenha a impressora acessível só na rede autorizada." },
  ] },
  { title: "Celulares", items: [
    { id: "mobile-install", revision: 1, kind: "manual", title: "Instalar no Android e iPhone", instruction: "Abra o endereço HTTPS. No Android use Instalar aplicativo. No iPhone, abra no Safari e use Compartilhar › Adicionar à Tela de Início." },
    { id: "push", revision: 1, kind: "automatic", probe: "push", title: "Notificações push", instruction: "A configuração do servidor aparece aqui. Abra o aplicativo instalado e teste a autorização e o recebimento em cada aparelho." },
    { id: "media", revision: 1, kind: "manual", title: "Câmera, microfone e anexos", instruction: "Autorize câmera e microfone no aparelho. Grave áudio, vídeo e foto em uma orientação de teste.", shortcut: "team" },
  ] },
  { title: "Backup", items: [
    { id: "backup-five", revision: 1, kind: "manual", title: "Backup incremental a cada 5 minutos", instruction: "Marque após configurar a tarefa e conferir duas execuções seguidas com registro de sucesso." },
    { id: "backup-daily", revision: 1, kind: "manual", title: "Cópia diária e restauração", instruction: "Confirme o envio ao Drive e restaure uma cópia de teste antes de concluir.", links: [{ label: "Google Drive", href: "https://drive.google.com/" }] },
  ] },
  { title: "Guias e entregas", items: [
    { id: "internal-guide", revision: 1, kind: "manual", title: "Guias para a equipe", instruction: "Abra o Guia da Página, a Lista Geral e a Busca com cada perfil. Confira se o áudio lê as instruções atualizadas." },
    { id: "lot-2b", revision: 1, kind: "planned", title: "Lote 2B · Mesas, Pagamentos e Agenda", instruction: "Incluir recuperação de rascunhos e conciliação de pagamentos na homologação." },
    { id: "stock", revision: 1, kind: "planned", title: "Bloco 3 · Estoque e inventário", instruction: "Incluir inventário inicial, unidades de medida e baixa vinculada à venda." },
    { id: "cost", revision: 1, kind: "planned", title: "Bloco 4 · Custos e Gestão", instruction: "Incluir verificação da ficha técnica e dos custos por produto." },
    { id: "future", revision: 1, kind: "planned", title: "Expansões · Fiscal e Câmeras", instruction: "Registrar pré-requisitos e testes de implantação quando esses módulos forem entregues." },
  ] },
];
