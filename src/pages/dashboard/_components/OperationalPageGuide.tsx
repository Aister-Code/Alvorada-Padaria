import { useContext, useEffect, useId, useRef, useState } from "react";
import { Bike, ChevronRight, ClipboardList, FolderOpen, House, Info, ListChecks, Map, Menu, NotebookPen, Package, Receipt, Search, Square, UserRound, Volume2, Wallet, type LucideIcon } from "lucide-react";
import { Tabs } from "radix-ui";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { hasOperationalRole, hasSoloShiftAuthorization, isManagerRole } from "@/convex/auth/rolePermissions";
import { canReceiveCatalog } from "@/pages/catalog-reception/access";
import { getModulesForRole, getQuickSectors, hasProductionFunction, type QuickSectorPage } from "../_lib/modules";
import { OperationalDialog } from "./OperationalDialog";
import { operationalMenuRowClassName } from "./OperationalMenuSection";
import { OperationalSectorContext } from "./OperationalSectorSwitcher";

export type GuideKey = "inicio" | QuickSectorPage | "people" | "schedule" | "permissions" | "customers" | "onlineCatalog" | "equipment" | "management" | "attention" | "productReviews" | "production" | "separation" | "agenda" | "turnChecklists";
type GuideItem = { label: string; text: string; icon: LucideIcon };
type GuideSection = { title: string; items: GuideItem[] };
type GuideDefinition = { name: string; title: string; description: string; sections: GuideSection[] };
type GuideEntry = { id: GuideKey; icon: LucideIcon };
type GuideSector = Pick<ReturnType<typeof getQuickSectors>[number], "page" | "icon">;

const guides: Record<GuideKey, GuideDefinition> = {
  inicio: {
    name: "Início", title: "Guia do Início", description: "Cartões, contadores e atalhos",
    sections: [
      { title: "Cabeçalho e busca", items: [
        { icon: UserRound, label: "Perfil e turno", text: "Mostra o operador, a unidade e quem está no turno." },
        { icon: Search, label: "Lupa e Busca geral", text: "A Lupa encontra fichas. A Busca geral do guia encontra funções disponíveis para o seu perfil e unidade." },
        { icon: Menu, label: "Preferências e saída", text: "Os menus do Início e dos setores começam com Preferências. As rotinas da tela ficam no meio. Para encerrar a sessão, use Conta → Sair no final." },
      ] },
      { title: "Setores e atalhos", items: [
        { icon: FolderOpen, label: "Contadores dos cartões", text: "O selo de pasta mostra o total em andamento. Os números abaixo mostram cada etapa." },
        { icon: ListChecks, label: "Checklists", text: "O segundo atalho do rodapé mostra os pedidos com checklist pendente na unidade. Abra para ver os grupos por setor e etapa, conferir prazos e acessar a Jornada 360º." },
        { icon: ListChecks, label: "Rodapé", text: "Início retorna aos setores. Em Atenção, abra o bloco desejado e confira quem precisa agir." },
        { icon: Wallet, label: "Gestão", text: "Dono e Gerente abrem a Central de Gestão pelo quarto atalho do rodapé. Clientes também está no Caixa, no PDV e na Busca, conforme seu acesso." },
        { icon: UserRound, label: "Multitarefas", text: "Quando ativa na unidade, a Operação Enxuta facilita alternar setores e concluir as etapas autorizadas com o mesmo login." },
      ] },
    ],
  },
  turnChecklists: {
    name: "Checklists do turno", title: "Guia de Checklists do turno", description: "Pendências da Jornada 360º por setor e etapa",
    sections: [{ title: "Fila e revisão", items: [
      { icon: ListChecks, label: "Pedidos pendentes", text: "Veja os pedidos autorizados da unidade e os prazos da etapa atual. Os mais urgentes aparecem primeiro. Use Carregar mais pedidos quando houver outros resultados. Se a consulta falhar, use Tentar novamente no painel." },
      { icon: Receipt, label: "Checklist e Jornada", text: "Use Itens do checklist para marcar preparo e conferência na própria fila, conforme seu acesso. Dono e Gerente também podem marcar a revisão gerencial na prévia. Use Abrir Jornada 360º para ver o pedido completo." },
    ] }],
  },
  delivery: {
    name: "Delivery", title: "Guia do Delivery", description: "Recebidos, preparo, entrega e acerto",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Etapas e contadores", text: "O número maior mostra quantos pedidos estão na etapa. O sino aparece depois do número de pendências da etapa. No Início, a pasta do Delivery mostra os pedidos em aberto." },
        { icon: Search, label: "Lupa", text: "Procura pedidos que seu perfil pode consultar." },
        { icon: ListChecks, label: "Menu do Delivery", text: "Os pedidos do Delivery aparecem em lista. No menu, abra Conversas e WhatsApp ou Turnos e horas dos entregadores, conforme seu acesso." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Jornada 360º do pedido", text: "Toque em Entrada dentro de Ações do pedido ou no relógio da ficha. Veja o status financeiro, os horários registrados, a etapa atual e a previsão configurada. A etapa ativa reúne o checklist e as ações disponíveis para seu perfil. Abra as etapas futuras para consultar regras e prazos." },
        { icon: ListChecks, label: "Checklist da etapa", text: "Toque no ícone de checklist ao lado dos três pontos para abrir a Jornada 360º com a etapa atual expandida e o contador de marcos concluídos. O ponto no ícone indica pendência operacional. Em Mais ações, donos e gerentes podem confirmar ou desmarcar a revisão gerencial. Preparo, conferência e entrega usam os controles de cada operação. Com o Guia passo a passo ativo, Enviar para Prontos recebe dois pulsos quando o envio está liberado, inclusive com a ficha recolhida." },
        { icon: ListChecks, label: "Prazos por etapa", text: "Na gestão, abra Prazos por etapa em Ações do pedido ou pelo resultado correspondente da Busca. Os dois atalhos abrem o formulário da unidade." },
        { icon: Wallet, label: "Venda a prazo / convênio", text: "Abra Cliente em Ações do pedido. Se a ficha estiver sem cliente vinculado, selecione ou cadastre um antes de abrir as condições." },
        { icon: Bike, label: "Liberar para entrega", text: "Em Prontos, abra a ficha, confira os itens e selecione o entregador. Use Liberar para entrega quando a conferência estiver concluída." },
        { icon: Package, label: "Sachês e embalagens em Prontos", text: "Abra a ficha do pedido e confira a quantidade de cada sachê ou embalagem antes de fechar a sacola. Confirme a lista para liberar para entrega ou retirada no balcão. A baixa física é registrada na venda confirmada." },
        { icon: Bike, label: "Ficha na etapa Entrega", text: "Abra a ficha para consultar os nomes em Conferido e Atendimento. O título Itens do pedido mostra a quantidade na ficha expandida. Toque nele para ver os itens, observações e retiradas. Confira a situação, o meio de pagamento e o valor na faixa financeira. Quando houver saldo, use Ver recebimento. Antes de sair, marque Recebi e conferi o pedido." },
        { icon: Wallet, label: "Ficha na etapa Acerto", text: "Confira o entregador e a faixa financeira. Abra Detalhes para ver os nomes em Conferido e Atendimento, o endereço e a quantidade junto de Itens do pedido. Use a ação do rodapé para registrar a volta à loja, devolver ou recolher a maquineta ou concluir o acerto, conforme o seu acesso. Em Concluir acerto, confira a taxa de entrega entre Subtotal e Total quando houver cobrança. Use Problema no pagamento para registrar uma ocorrência." },
        { icon: Wallet, label: "Conferir acerto da entrega", text: "Ao voltar, resolva a maquineta e apresente o acerto ao Caixa, quando exigido. Com o aparelho em mãos, o Caixa toca em Confirmar recebimento físico. Se o turno estiver em fechamento e o repasse aguardar confirmação, abra Turno do Caixa e use Voltar à conferência." },
        { icon: Receipt, label: "Detalhes e histórico do pedido", text: "Nos três pontos de Entrega ou Acerto, expanda o grupo que deseja consultar. Informações do pedido mostra o telefone formatado. Abra Histórico do pedido para ver os registros. Se uma consulta falhar, toque em Tentar novamente no próprio histórico." },
        { icon: Wallet, label: "Maquinetas", text: "Confira o status, o responsável e quem registrou a retirada, com data e hora. Abra Pedidos vinculados para ver os pedidos e valores de cartão registrados. Quando houver devolução pendente, essa lista abre na ficha e o Caixa usa Confirmar recebimento da maquineta. No rodapé Retorno à loja, use Ver saída para abrir o Acerto e registrar a volta da rota. Em Trocar responsável, escolha transferir ou recolher a maquineta. Consulte também Equipamentos do turno no Caixa ou na Gestão." },
        { icon: Bike, label: "Turnos e horas dos entregadores", text: "Em Nova escala, use o Formulário de novo período. Escolha um período para preencher o horário ou informe o início e o fim. Se houver mais de um entregador disponível, faça a escolha na ficha do pedido. Consulte Períodos ativos no cartão abaixo. Use Exceções e acerto para ajustes por data e Horários para configurar o expediente da unidade." },
        { icon: Wallet, label: "Pago online e A receber", text: "O Pix do catálogo chega à fila após confirmação do banco. Confira o saldo e a forma de pagamento na ficha antes de cobrar na entrega ou retirada." },
      ] },
    ],
  },
  presencial: {
    name: "Balcão", title: "Guia do Balcão", description: "Fila, preparo e conferência",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Fila do Balcão", text: "Em andamento reúne os pedidos da fila. Aguardando preparo indica quantos ainda esperam entrar em preparo. Use Em preparo ou Prontos para filtrar." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: Receipt, label: "Fichas", text: "Abra a ficha para acompanhar os itens e as ações disponíveis na etapa." },
        { icon: ListChecks, label: "Jornada 360º no Balcão", text: "Abra Ações do pedido e toque em Entrada ou em Jornada 360º. A etapa atual mostra o checklist e as ações disponíveis de venda, preparo, retirada ou pagamento." },
      ] },
    ],
  },
  mesas: {
    name: "Mesas", title: "Guia de Mesas", description: "Mapa e comandas",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Map, label: "Mapa de mesas", text: "Abre a visão das mesas. Os filtros mostram os pedidos da etapa selecionada." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: NotebookPen, label: "Comandas", text: "Escolha a mesa e abra a comanda para consultar os itens registrados." },
        { icon: ListChecks, label: "Jornada 360º da comanda", text: "Abra o relógio ou o checklist da ficha para acompanhar rodada, preparo, serviço e fechamento. Abra a etapa atual para registrar os itens servidos ou consultar o fechamento, conforme sua permissão." },
        { icon: ListChecks, label: "Rascunho da rodada", text: "Reabra a comanda no mesmo aparelho para retomar item, quantidade ou observação. Salvo neste aparelho indica uma edição local. Confirmado no servidor indica que a gravação foi aceita." },
        { icon: Package, label: "QR da mesa", text: "O pedido vai direto para o preparo. O cliente recebe a confirmação na tela e pode optar pelo aviso por WhatsApp quando o serviço estiver disponível. O QR do Balcão mantém a confirmação do atendente." },
      ] },
    ],
  },
  caixa: {
    name: "Caixa", title: "Guia do Caixa", description: "Recebimentos, turno e vendas por setor",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Wallet, label: "Recebimentos", text: "Reúne pagamentos a tratar. Abra o registro para conferir os valores." },
        { icon: Receipt, label: "Pix do catálogo", text: "Confira a indicação Pago online na ficha e cobre apenas o saldo exibido. Use a conferência para os recebimentos ainda pendentes." },
        { icon: Wallet, label: "Retomar recebimento", text: "Os valores, as formas e o troco em edição ficam salvos no aparelho. Se a conexão cair durante o envio, toque em Tentar novamente para consultar se a mesma tentativa já foi confirmada. Só cobre um novo valor depois de conferir o saldo." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Fechamento guiado", text: "Abra Fechamento de caixa no Turno. Resolva as pendências na própria lista, informe o dinheiro contado na Conferência da gaveta e siga para Repasse ao cofre. Se houver diferença, revise a contagem ou peça validação à gerência." },
        { icon: ListChecks, label: "Voltar à conferência", text: "Se o turno estiver em fechamento e nenhum repasse tiver sido confirmado, informe por que precisa voltar. Depois, resolva o que falta antes de contar e registrar o repasse outra vez." },
        { icon: Receipt, label: "Vendas de hoje", text: "Escolha período, unidade autorizada e setor. O total soma o valor confirmado de cada venda. Um pedido misto pode aparecer em mais de um setor, mas conta apenas uma vez no total geral. Itens sem categoria reconhecida ficam em Sem setor identificado." },
        { icon: Wallet, label: "Envio ao cofre", text: "Com Operação Enxuta autorizada, o titular pode registrar e confirmar o fechamento com envio ao cofre. Repasse exige outro responsável." },
      ] },
    ],
  },
  agenda: {
    name: "Agenda", title: "Guia da Agenda", description: "Compromissos e rascunhos do aparelho",
    sections: [{ title: "Edição de compromissos", items: [
      { icon: NotebookPen, label: "Retomar rascunho da Agenda", text: "Abra a Agenda no mesmo aparelho e na mesma unidade para retomar uma edição. Salvo neste aparelho indica um rascunho. Confirmado no servidor aparece depois de salvar o compromisso." },
      { icon: ListChecks, label: "Revisar na versão atual", text: "Se o compromisso mudou em outra sessão, confira os dados preservados e escolha Revisar na versão atual antes de salvar novamente." },
    ] }],
  },
  venda: {
    name: "PDV", title: "Guia do PDV", description: "Novo pedido",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Receipt, label: "Novo pedido", text: "Use Novo pedido para iniciar um atendimento." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Itens e recebimento", text: "Escolha os produtos e revise o pedido antes de confirmar o recebimento. Toque em Cliente do pedido para localizar ou cadastrar a pessoa." },
        { icon: ListChecks, label: "Jornada 360º no PDV", text: "Abra Jornada 360º no cabeçalho do pedido ou em Revisar pedido. Confira a venda, as etapas previstas e o pagamento. Use a etapa ativa para acessar a revisão e confirmar o pedido." },
      ] },
    ],
  },
  estoque: {
    name: "Estoque", title: "Guia do Estoque", description: "Saldo, compras, ficha técnica, bancada e inventário por unidade",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Package, label: "Lista de preços", text: "Selecione Matriz ou Filial para consultar preços e disponibilidade. O perfil Dono pode abrir Consolidado para comparar preços e custos por unidade. Para editar custo, escolha a fonte e abra Editar custo originário." },
        { icon: Wallet, label: "Margens deste mês", text: "Na Lista de Preços, abra Margens deste mês para ver o custo médio apurado da unidade e a margem no preço atual. A Gestão define o mínimo. Produtos ou meses sem custo comprovado aparecem com margem pendente." },
        { icon: Package, label: "Copiar preços para a Filial", text: "Com acesso gerencial às duas unidades, selecione a Filial e confira a cópia de preços base e de opções. A cópia preserva preços locais e custos. Use Editar preços para alterar valores apenas da Filial." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: FolderOpen, label: "Cadastro de itens", text: "Escolha Fabricação própria, Revenda ou Insumo, embalagem ou sachê. Use a ficha técnica para fabricação própria e a compra para revenda. Para ofertar insumos na Lista de Preços interna, no Balcão e no PDV, habilite Vender avulso e cadastre o preço. Insumos ficam fora do Catálogo Online e de Mesas." },
        { icon: FolderOpen, label: "Conferência de sachês", text: "Ajuste os sachês usados na conferência de pedidos com o acesso gerencial." },
        { icon: Package, label: "Saldo e compras", text: "Selecione a unidade em Estoque físico. Busque o item e registre a quantidade recebida e o valor total. A entrada atualiza o saldo e o custo local. Revise os saldos negativos e os cadastros que precisarem de ajuste." },
        { icon: Package, label: "Ficha técnica", text: "Selecione um produto de fabricação própria. Registre o rendimento e os componentes. Nos perecíveis, informe a quantidade bruta e a parte aproveitável. Marque sachês e embalagens para a conferência em Prontos." },
        { icon: ClipboardList, label: "Fechamento da bancada", text: "Informe a quantidade aproveitável e onde será guardada. Para descarte, registre a quantidade e o motivo. O descarte diminui o saldo da unidade." },
        { icon: ClipboardList, label: "Inventário da unidade", text: "Conte os itens e envie para aprovação. O gerente revisa as diferenças e aprova ou solicita recontagem. A primeira aprovação ativa a baixa por venda na unidade. Ajuste a frequência em dias para a próxima contagem." },
      ] },
    ],
  },
  entregas: {
    name: "Minhas entregas", title: "Guia de Minhas entregas", description: "Pedidos atribuídos e acerto",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: Bike, label: "Filas de entrega", text: "Os quadros mostram os pedidos atribuídos a você em cada etapa." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: ListChecks, label: "Saída e retorno", text: "Abra a ficha para confirmar o recebimento, registrar a saída e verificar as ações de retorno ou acerto disponíveis." },
        { icon: Wallet, label: "Valor a cobrar", text: "Confira o saldo e a forma de pagamento no pedido. Quando estiver pago online, siga a entrega de acordo com a ficha." },
      ] },
    ],
  },
  people: {
    name: "Colaboradores", title: "Guia de Colaboradores", description: "Cadastro e acessos da equipe",
    sections: [
      { title: "Buscar e filtrar", items: [
        { icon: Search, label: "Nome, código, cargo e unidade", text: "Use a busca e os filtros para encontrar a pessoa. O botão Colaboradores reúne Ativos, Inativos e Todos." },
      ] },
      { title: "Ações na ficha", items: [
        { icon: UserRound, label: "Novo operador e edição", text: "Cadastre pelo botão ao lado da busca. Use o lápis para atualizar os dados, redefinir o PIN e confirmar a ativação ou a inativação." },
        { icon: ListChecks, label: "Escala e permissões", text: "O calendário abre a escala da pessoa. O escudo abre as permissões dela na unidade." },
      ] },
    ],
  },
  schedule: {
    name: "Escala", title: "Guia da Escala", description: "Turnos e funções da equipe",
    sections: [
      { title: "Unidade, data e turno", items: [
        { icon: ListChecks, label: "Filtros e período", text: "A Escala mostra Hoje no topo com os filtros recolhidos logo abaixo. Na visão Dia, somente o turno em andamento na data exibida abre por padrão. Fora dos horários dessa data, todos iniciam recolhidos. Toque na seta de um turno para abrir ou recolher suas fichas. O total de pessoas continua visível. Abra Filtros e período para buscar por nome ou código, escolher a unidade, consultar um turno específico e navegar entre Dia, Semana, Mês e Histórico. Na Semana, use as setas para abrir cada dia e turno. Use Histórico para consultar meses encerrados." },
      ] },
      { title: "Montagem e cobertura", items: [
        { icon: UserRound, label: "Escalar e conciliar funções", text: "Use Escalar colaborador para vincular a pessoa ao turno. No menu da ficha, concilie outra função com horário, troque o colaborador ou remova a função sem escolher substituto." },
        { icon: NotebookPen, label: "Tarefas e orientações", text: "Solicitar tarefa leva os dados da escala para a Agenda. Enviar correção ou orientação aceita texto, áudio, vídeo, foto e anexos." },
        { icon: Info, label: "Ajuste retroativo", text: "Meses encerrados são somente consulta. Para mudar uma data passada do mês vigente, confirme com PIN de Gerente ou Dono. O histórico do turno registra o responsável." },
      ] },
    ],
  },
  permissions: {
    name: "Permissões", title: "Guia de Permissões", description: "Funções, autorizações e Turno Sozinho",
    sections: [
      { title: "Funções e autorizações", items: [
        { icon: UserRound, label: "Unidade e setor principal", text: "Escolha a unidade e expanda o setor principal. Abra o colaborador para ajustar suas funções adicionais e autorizações." },
        { icon: ListChecks, label: "Operação Enxuta / Turno Sozinho", text: "Dono e Gerente têm autorização nativa. Para os demais, use a chave da pessoa na unidade. Quem tem a autorização pode preparar e conferir sachês, e o titular pode confirmar o envio ao cofre. O repasse continua exigindo outro responsável." },
      ] },
    ],
  },
  customers: {
    name: "Clientes", title: "Guia de Clientes", description: "Cadastro, pedidos e contas",
    sections: [
      { title: "Busca e unidade", items: [
        { icon: Search, label: "Código, nome ou telefone", text: "Busque pelo cadastro e escolha a unidade quando houver mais de uma disponível." },
      ] },
      { title: "Ações na ficha", items: [
        { icon: UserRound, label: "Editar", text: "Atualize o cadastro, o celular e o endereço de entrega conforme seu acesso." },
        { icon: Receipt, label: "Pedidos e Contas", text: "Pedidos abre o histórico da unidade, incluindo pedidos quitados. Contas aparece para os perfis autorizados e segue as regras financeiras da Matriz." },
      ] },
    ],
  },
  onlineCatalog: {
    name: "Catálogo Online e APIs", title: "Guia de Catálogo Online e APIs", description: "Checkout, horários e integrações",
    sections: [
      { title: "Pagamentos e funcionamento", items: [
        { icon: Wallet, label: "Exigir pagamento 100% online", text: "A chave remove pagamentos na entrega e na retirada. O Pix entra na fila após confirmação. Confira a disponibilidade do Pix e o status do cartão online antes de ativar." },
        { icon: Map, label: "Taxas e horário", text: "Revise as taxas de entrega e configure o horário do catálogo. Fora da faixa cadastrada, o sistema bloqueia novos envios." },
        { icon: ListChecks, label: "Prazos por etapa", text: "Configure aceite, preparo, conferência e deslocamento por turno. Um ajuste de produto prevalece sobre a categoria, e o prazo do turno atende aos demais itens." },
        { icon: Bike, label: "Previsão de entrega no carrinho", text: "Ative a chave após configurar uma faixa. O cliente vê o prazo antes de finalizar. A fila da cozinha pode acrescentar minutos conforme a regra cadastrada." },
        { icon: Info, label: "Homologação e WhatsApp", text: "Confira o status das integrações e faça testes autorizados de cobrança e mensagens da jornada, até a entrega ou retirada." },
        { icon: Info, label: "WhatsApp em Meus pedidos", text: "Selecione o contato ativo do catálogo. No acompanhamento, Falar com atendente abre esse WhatsApp com o número do pedido na mensagem. Sem contato ativo salvo, a opção abre a conversa interna." },
      ] },
    ],
  },
  attention: {
    name: "Centro de Atenção", title: "Guia do Centro de Atenção", description: "Pendências em blocos e ações na própria tela",
    sections: [
      { title: "Blocos e filtros", items: [
        { icon: ListChecks, label: "Abrir um bloco", text: "Toque no título do bloco para abrir suas pendências. O contador acompanha a unidade e o filtro selecionados. Use Ver mais deste bloco para consultar a próxima página." },
        { icon: Search, label: "Exibir", text: "Escolha Em aberto, Prioridade alta ou Com outra pessoa. Revisões de cadastro abre a fila gerencial da Matriz." },
      ] },
      { title: "Resolver e acompanhar", items: [
        { icon: Receipt, label: "Ação no painel", text: "Abra a pendência e confira o responsável. A ação disponível respeita suas permissões. Quando o sistema confirmar a conclusão, o painel atualiza a lista sem trocar de tela." },
        { icon: Bike, label: "Aguardando aceite", text: "Se você trocar o entregador, o pedido aguarda a confirmação do novo responsável. O retorno da saída e o recebimento físico da maquineta são ações distintas." },
        { icon: UserRound, label: "Tarefa e ciência", text: "Use Concluir tarefa depois de realizar a atividade. Dar ciente registra a leitura. Se a consulta dos blocos falhar, toque em Tentar novamente ou abra Mensagens e histórico." },
        { icon: Receipt, label: "Impressão pendente", text: "Se a estação habilitada estiver offline e houver fila, abra Ver equipamentos para conferir a impressora." },
      ] },
    ],
  },
  productReviews: {
    name: "Revisões de cadastro", title: "Guia da revisão de cadastro", description: "Conferência de produtos na Gestão da Matriz",
    sections: [
      { title: "Preenchimento", items: [
        { icon: ListChecks, label: "Falta preencher", text: "Abra a faixa recolhida e toque em um atalho para ir ao campo. Se tentar salvar com pendências, a faixa abre para mostrar o que falta." },
        { icon: Receipt, label: "Preços de venda e classificação e custo", text: "Confira os preços cobrados do cliente em Preços de venda. Em Classificação e custo, confira o setor sugerido, a unidade de venda e a fonte antes de conferir o custo. Se faltar valor, abra Editar custo originário." },
        { icon: Package, label: "Disponibilidade e foto", text: "Confirme a disponibilidade na Matriz. Informe o motivo se estiver indisponível. Use Selecionar foto ou Trocar foto para abrir um arquivo JPG, PNG ou WebP do aparelho." },
        { icon: ListChecks, label: "Dados do produto", text: "Abra Dados do produto para conferir nome, categoria, origem e descrição. A ficha registra a fonte informada para o custo de referência." },
      ] },
      { title: "Salvar e aprovar", items: [
        { icon: Receipt, label: "Rodapé da revisão", text: "Use Salvar rascunho para retomar a revisão depois ou Voltar à fila para escolher outro produto. Salvar e ir para o próximo só avança quando o sistema confirma a aprovação." },
      ] },
    ],
  },
  management: {
    name: "Gestão", title: "Guia da Gestão", description: "Atalho no rodapé do Início",
    sections: [{ title: "Central de Gestão", items: [
      { icon: House, label: "Abrir Gestão", text: "No Início, toque em Gestão no rodapé após Atenção. O atalho aparece para Dono e Gerente." },
      { icon: ListChecks, label: "Configuração Inicial", text: "O Dono seleciona a unidade e acompanha os sete passos até a primeira venda. Abra os cadastros pelo próprio roteiro. Depois da aprovação do inventário inicial, percorra a simulação de pedido, preparo, conferência, pagamento e fechamento." },
      { icon: ListChecks, label: "Resumo do Turno", text: "No topo, confira vendas desde a abertura do Caixa, diferenças, cancelamentos, devoluções, equipamentos e tarefas atrasadas da escala. Sem turno aberto, as vendas usam o dia da unidade. Toque na linha para abrir o fluxo correspondente quando disponível." },
      { icon: UserRound, label: "Equipe & Operação", text: "Abra Usuários e Permissões, Escala de Trabalho, Agenda de Tarefas, Comissionamento ou Histórico de representação." },
      { icon: Wallet, label: "Resultados e custos por unidade", text: "Cadastre as despesas em Custos fixos e margem mínima. Em Financeiro e Resultados, abra Lucro líquido por setor e comparativo, escolha a unidade, o setor e os períodos. O Dono pode comparar também o consolidado. Confira as lacunas antes de usar o lucro." },
      { icon: Wallet, label: "Comissões comerciais", text: "Em Equipe e Operação, abra Comissionamento e selecione a unidade. Defina percentual, meta e vigência por setor ou colaborador. Confira o resumo individual do mês para pagamento." },
      { icon: Package, label: "Produtos, Estoque & Custos", text: "Consulte o catálogo, os preços e o estoque. Na Matriz, abra Revisões de cadastro para conferir e aprovar produtos." },
      { icon: Wallet, label: "Financeiro & Resultados", text: "Abra Vendas e Faturamento por Setor para consultar a unidade no Caixa. Clientes e Contas a Receber também ficam neste grupo." },
      { icon: Receipt, label: "Canais & Estrutura", text: "Consulte Catálogo Online e APIs, Empresa e Recebimentos e Equipamentos do turno, conforme o acesso da unidade." },
      { icon: Receipt, label: "Automações e aprovações", text: "Em Canais & Estrutura, revise as chaves de horário, previsão no carrinho e pagamento online da Matriz. O pagamento online obrigatório só pode ser alterado pelo Dono. A tela identifica as rotinas automáticas e as que dependem de aprovação humana." },
      { icon: Package, label: "Células setoriais", text: "Em Produtos, Estoque & Custos, confira nome, ordem e estado das células da unidade. A chave de cada célula preserva os vínculos de classificação existentes." },
    ] }],
  },
  equipment: {
    name: "Equipamentos do turno", title: "Guia de Equipamentos do turno", description: "Maquinetas e impressoras",
    sections: [
      { title: "Maquinetas", items: [
        { icon: Wallet, label: "Custódia e ações da ficha", text: "Confira o setor, o responsável e a retirada. Nova maquineta fica no cabeçalho para a gestão. Relatório abre na maquineta selecionada e Histórico mostra as movimentações." },
        { icon: UserRound, label: "Trocar responsável", text: "Selecione transferir para colaborador ou setor, ou recolher para o Caixa. Dono e Gerente podem efetivar a troca e avisar o portador anterior. O Caixa solicita a troca, que depende do aceite do portador ou de autorização gerencial." },
        { icon: ListChecks, label: "Entregar e receber a maquineta", text: "Escolha o entregador e confirme a entrega no cartão. O entregador aceita a maquineta. Quando ela voltar e a devolução tiver sido solicitada, o Caixa confirma o recebimento físico com o aparelho em mãos." },
      ] },
      { title: "Conferência do turno", items: [
        { icon: Receipt, label: "Impressoras", text: "Confira a conexão da estação, se a Elgin i9 está pronta e quantos trabalhos aguardam ou estão em impressão. O fundo de troco fica em Caixa, na aba Turno." },
      ] },
    ],
  },
  production: {
    name: "Produção", title: "Guia de Produção", description: "Postos, itens e preparo",
    sections: [{ title: "Fila e fichas", items: [
      { icon: ListChecks, label: "Itens e personalizações", text: "Abra o pedido no seu posto e confira quantidade, adicionais e observações antes de avançar o preparo." },
      { icon: Wallet, label: "Pix online", text: "Pedidos públicos pagos com Pix entram no fluxo depois da confirmação do banco. Siga as tarefas de preparo da ficha." },
    ] }],
  },
  separation: {
    name: "Separação e conferência", title: "Guia de Separação e conferência", description: "Itens, correções e liberação",
    sections: [{ title: "Conferência do pedido", items: [
      { icon: ListChecks, label: "Conferido e Devolver", text: "Confira cada item. Se faltar preparo, devolva a ficha com o motivo para quem precisa corrigir. A indicação A corrigir aparece na etapa Em preparo." },
      { icon: Wallet, label: "Pagamento", text: "Confira na ficha se o pedido já foi pago online ou se há saldo a receber na entrega ou retirada." },
    ] }],
  },
};

function currentGuide(name: string, active: QuickSectorPage | undefined): GuideDefinition {
  if (active && (name === "Presencial" || name === "Lista de preços")) return guides[active];
  return Object.values(guides).find((guide) => guide.name === name) ?? {
    name,
    title: `Guia da Página · ${name}`,
    description: "",
    sections: [
      { title: "Topo e filtros", items: [
        { icon: ListChecks, label: "Título e filtros", text: "O título identifica a rotina. Os filtros e as ações aparecem conforme a etapa e o seu acesso." },
      ] },
      { title: "Ações da rotina", items: [
        { icon: Receipt, label: "Fichas", text: "Abra a ficha para consultar os dados e as ações disponíveis." },
      ] },
    ],
  };
}

// Position the shared dialog at the bottom on mobile while leaving space for any operational notice.
const guideDialogPlacement = `
  [data-operational-dialog-panel] > div:has(> div > [data-operational-guide-emblem]) {
    position: relative;
    padding-inline-start: 3.5rem;
  }
  @media (max-width: 639px) {
    [role="dialog"]:has(> [data-operational-dialog-panel] > [data-operational-dialog-body] > [data-operational-page-guide]):not(:has(> [data-operational-notice-slot])) {
      top: auto !important;
      bottom: env(safe-area-inset-bottom, 0px);
      min-height: min(34rem, calc(100dvh - 4rem - env(safe-area-inset-bottom, 0px)));
      max-height: calc(100dvh - 4rem - env(safe-area-inset-bottom, 0px)) !important;
      width: min(100vw, 32rem);
      border-radius: 1.25rem 1.25rem 0 0;
    }
  }
`;

export function PageGuidePreference() {
  const appearance = useOperatorAppearance();
  const switchId = useId();
  if (!appearance) return null;
  return <div className="flex items-center justify-between gap-2 px-2">
    <label htmlFor={switchId} className="grid cursor-pointer py-1">
      <strong>Exibir Guia da Página</strong>
      <span className="text-sm text-muted-foreground">
        {appearance.showPageGuide ? "Ativado em todas as telas" : "Oculto em todas as telas"}
      </span>
    </label>
    <Switch id={switchId} checked={appearance.showPageGuide} onCheckedChange={appearance.setPageGuide} />
  </div>;
}

export function OperationalPageGuide({ title, guideId, sector, unit, sectors, onOpenHelp }: {
  title: string;
  guideId?: GuideKey;
  sector?: string;
  unit?: string;
  sectors?: readonly GuideSector[];
  onOpenHelp?: () => void;
}) {
  const appearance = useOperatorAppearance();
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const navigation = useContext(OperationalSectorContext);
  if (!appearance?.showPageGuide) return null;

  const operator = access?.operator;
  const activeUnit = unit ?? operator?.units.find((item) => item !== "*");
  const current = guideId ? guides[guideId] : currentGuide(sector ?? title, navigation?.active);
  const entries: GuideEntry[] = [];
  if (access?.ready && operator && activeUnit && operator.units.some((item) => item === activeUnit || item === "*")) {
    if (delegation?.active) {
      const matching = (Object.keys(guides) as GuideKey[]).find((key) => guides[key] === current);
      if (matching) entries.push({ id: matching, icon: Info });
    } else {
      const catalogAvailable = canReceiveCatalog(operator);
      const solo = hasSoloShiftAuthorization(operator, activeUnit);
      const courier = operator.role === "delivery" && (!solo || !catalogAvailable);
      const authorizedSectors = sectors ?? navigation?.sectors ??
        getQuickSectors(operator, activeUnit, catalogAvailable, solo, true);
      if (!courier) entries.push({ id: "inicio", icon: House }, { id: "turnChecklists", icon: ListChecks });
      if (!courier) entries.push({ id: "attention", icon: ListChecks });
      entries.push({ id: "agenda", icon: NotebookPen });
      entries.push(...authorizedSectors.map(({ page, icon }) => ({ id: page, icon })));
      const modules = getModulesForRole(operator, { unit: activeUnit, production: false });
      if (!entries.some(({ id }) => id === "estoque") &&
          modules.some(({ id }) => id === "estoque")) {
        entries.push({ id: "estoque", icon: Package });
      }
      if (modules.some(({ id }) => id === "clientes")) entries.push({ id: "customers", icon: UserRound });
      if (isManagerRole(operator.role)) {
        entries.push({ id: "management", icon: Wallet });
        entries.push({ id: "people", icon: UserRound }, { id: "schedule", icon: ListChecks }, { id: "permissions", icon: Info });
        if (activeUnit === "matriz") entries.push({ id: "onlineCatalog", icon: Wallet });
        if (activeUnit === "matriz") entries.push({ id: "productReviews", icon: Package });
      }
      if (activeUnit === "matriz") {
        if (hasOperationalRole(operator, ["gerente", "caixa"], activeUnit)) entries.push({ id: "equipment", icon: Wallet });
        if (hasProductionFunction(operator, activeUnit)) entries.push({ id: "production", icon: ListChecks });
        if (hasOperationalRole(operator, ["separacao", "atendente", "caixa", "gerente"], activeUnit)) entries.push({ id: "separation", icon: Receipt });
      }
    }
  }

  return <PageGuideDialog
    key={JSON.stringify([operator?.operatorId, activeUnit, delegation?.active?.access, current.name])}
    current={current}
    entries={entries}
    buttonLabel={sector ? `Guia da Página · ${sector}` : "Guia da Página"}
    onOpenHelp={onOpenHelp}
  />;
}

function PageGuideDialog({ current, entries, buttonLabel, onOpenHelp }: {
  current: GuideDefinition;
  entries: GuideEntry[];
  buttonLabel: string;
  onOpenHelp?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"tela" | "geral">("tela");
  const [guideId, setGuideId] = useState<GuideKey>();
  const [speaking, setSpeaking] = useState<number>();
  const [audioError, setAudioError] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const screenTab = useRef<HTMLButtonElement>(null);
  const speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  const canSpeak = Boolean(speech && typeof SpeechSynthesisUtterance !== "undefined");
  const guide = guideId && entries.some(({ id }) => id === guideId) ? guides[guideId] : current;
  useEffect(() => {
    return () => {
      if (!utterance.current) return;
      utterance.current = null;
      speech?.cancel();
    };
  }, [speech]);

  function stopReading() {
    const wasReading = Boolean(utterance.current);
    utterance.current = null;
    if (wasReading) speech?.cancel();
    setSpeaking(undefined);
    setAudioError(false);
  }

  function changeTab(next: "tela" | "geral") {
    stopReading();
    setTab(next);
    const body = tabs.current?.closest<HTMLElement>("[data-operational-dialog-body]");
    if (body) body.scrollTop = 0;
  }

  function play(index: number, section: GuideSection) {
    const alreadyReading = speaking === index;
    utterance.current = null;
    speech?.cancel();
    setAudioError(false);
    if (alreadyReading || !speech) {
      setSpeaking(undefined);
      return;
    }
    const content = section.items.map(({ label, text }) => `${label}. ${text}`).join(" ");
    const reading = new SpeechSynthesisUtterance(content);
    reading.lang = "pt-BR";
    utterance.current = reading;
    const reset = () => {
      if (utterance.current !== reading) return;
      utterance.current = null;
      setSpeaking(undefined);
    };
    reading.onend = reset;
    reading.onerror = (event) => {
      if (utterance.current !== reading) return;
      reset();
      if (event.error !== "canceled" && event.error !== "interrupted") setAudioError(true);
    };
    setSpeaking(index);
    speech.speak(reading);
  }
  return <>
    <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-current hover:bg-white/10 hover:text-current"
      aria-label={buttonLabel} title="Guia da Página" onClick={() => {
        setGuideId(undefined);
        setTab("tela");
        setOpen(true);
      }}>
      <Info aria-hidden="true" className="size-5" />
    </Button>
    <OperationalDialog open={open} title={guide.title} subtitle="Ícones, contadores e ações da tela"
      headerActions={<span aria-hidden="true" data-operational-guide-emblem
        className="absolute start-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg bg-[#f6e9db] text-[#8c402b] dark:bg-[#49392b] dark:text-[#ffbf9f]">
        <Info className="size-5" />
      </span>}
      onClose={() => { stopReading(); setOpen(false); }}>
      <style>{guideDialogPlacement}</style>
      <Tabs.Root value={tab} onValueChange={(value) => changeTab(value === "geral" ? "geral" : "tela")}
        data-operational-page-guide>
        <div className="sticky top-0 z-10 bg-[#fffdfa] pb-3 dark:bg-card">
          <Tabs.List ref={tabs} aria-label="Conteúdo do guia" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted p-1">
            <Tabs.Trigger ref={screenTab} value="tela" className={guideTabClassName}>Guia desta tela</Tabs.Trigger>
            <Tabs.Trigger value="geral" className={guideTabClassName}>Lista Geral</Tabs.Trigger>
          </Tabs.List>
        </div>
        <Tabs.Content value="tela" className="space-y-2.5">
          {guide.sections.map((section, index) => (
            <section key={section.title} className="rounded-xl border border-border bg-muted/50 px-3 pb-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{index + 1} · {section.title}</h3>
                <Button type="button" variant="ghost" className="min-h-11 shrink-0 gap-1 px-2 text-[#8c402b] dark:text-[#ffbf9f]"
                  disabled={!canSpeak} aria-label={speaking === index ? `Parar áudio · ${section.title}` : `Ouvir · ${section.title}`}
                  onClick={() => play(index, section)}>
                  {speaking === index ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                  {speaking === index ? "Parar" : "Ouvir"}
                </Button>
              </div>
              <ul className="space-y-2.5">
                {section.items.map(({ icon: Icon, label, text }) => (
                  <li key={label} className="flex items-start gap-2 text-sm leading-snug">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f6e9db] text-[#8c402b] dark:bg-[#49392b] dark:text-[#ffbf9f]">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div><strong>{label}</strong><p className="text-muted-foreground">{text}</p></div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {(!canSpeak || audioError) && <p role="status" className="py-2 text-sm">Áudio indisponível neste navegador.</p>}
        </Tabs.Content>
        <Tabs.Content value="geral" className="space-y-2">
          <p className="text-sm text-muted-foreground">Telas disponíveis para seu perfil</p>
          <ul className="space-y-1.5">
            {entries.map(({ id, icon: Icon }) => (
              <li key={id}>
                <Button type="button" variant="ghost"
                  className={`${operationalMenuRowClassName} h-auto min-h-11 border border-border bg-muted/50 px-2 py-1.5 whitespace-normal`}
                  onClick={() => {
                    setGuideId(id);
                    changeTab("tela");
                    screenTab.current?.focus();
                  }}>
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-[#8c402b] dark:text-[#ffbf9f]" />
                  <span className="min-w-0 flex-1 text-left">
                    <strong className="block">{guides[id].name}</strong>
                    <span className="block text-xs font-normal text-muted-foreground">{guides[id].description}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                </Button>
              </li>
            ))}
          </ul>
        </Tabs.Content>
      </Tabs.Root>
      {onOpenHelp && <Button type="button" variant="ghost" className={operationalMenuRowClassName}
        onClick={() => { stopReading(); setOpen(false); onOpenHelp(); }}>Ajuda e suporte</Button>}
    </OperationalDialog>
  </>;
}

const guideTabClassName = "min-h-11 min-w-0 rounded-lg border border-transparent px-2 py-1 text-sm font-semibold text-muted-foreground data-[state=active]:border-border data-[state=active]:bg-[#fffdfa] data-[state=active]:text-foreground dark:data-[state=active]:bg-card";
