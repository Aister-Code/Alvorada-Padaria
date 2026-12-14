import type { CashHelpSection } from "@/auth/operationalNavigation";
import type { ReceivingSection } from "./ReceivingSettings";

type Target =
  | { cash: CashHelpSection }
  | { settings: ReceivingSection }
  | { deliveryEstimates: true }
  | { equipment: true }
  | { team: "people" | "schedule" | "permissions" }
  | { central: true }
  | { homeManagement: true | "first-sale" }
  | { turnChecklists: true }
  | { productReviews: true }
  | { agenda: true }
  | { page: "dashboard" | "entregas" | "producao" | "separacao" | "delivery" | "estoque" | "presencial" | "financeiro" | "encomendas" | "mesas" | "whatsapp" | "clientes" | "caixa" | "venda" };
export type HelpEntry = {
  name: string;
  path: string;
  terms: string;
  roles: readonly string[];
  target: Target;
  matriz?: boolean;
};
const cashRoles = ["caixa", "gerente"];
const manager = ["gerente"];
export const operationalHelpEntries: HelpEntry[] = [
  { name: "Sair da sessão", path: "Menu da tela › fim da lista › Conta › Sair", terms: "sair logout encerrar sessão conta preferências setor",
    roles: ["gerente", "atendente", "caixa", "producao", "separacao", "delivery", "estoque", "financeiro"], target: { page: "dashboard" } },
  { name: "Configuração Inicial · Primeira Venda", path: "Gestão › Configuração Inicial",
    terms: "dono primeira venda assistente passos teste simulação implantação inventário estoque inicial cadastros",
    roles: ["proprietaria", "proprietario"], target: { homeManagement: "first-sale" } },
  { name: "Fechamento guiado do Caixa", path: "Caixa › Turno › Fechamento de caixa",
    terms: "pendências para fechar conferir gaveta contar dinheiro saldo sangria cofre repasse voltar à conferência registrar volta maquineta concluir acerto",
    roles: cashRoles, target: { page: "caixa" }, matriz: true },
  { name: "Central de Gestão", path: "Início › Rodapé › Gestão", terms: "gerência painel gerencial atalho gestão rodapé início",
    roles: manager, target: { homeManagement: true } },
  { name: "Resumo do Turno", path: "Início › Gestão › Resumo do Turno", terms: "decisões pontas soltas vendas acumuladas cancelamentos devoluções caixa equipamentos tarefa vencida",
    roles: manager, target: { homeManagement: true } },
  { name: "Automações e células setoriais", path: "Início › Gestão", terms: "chaves on off aprovações rotina automática padaria lanchonete pizzaria conveniência setores unidade",
    roles: manager, target: { homeManagement: true } },
  { name: "Checklists do turno", path: "Início › Rodapé › Checklists", terms: "pedidos checklist pendente etapa setor urgência vencido abrir jornada marcar revisão preparo conferência",
    roles: ["gerente", "atendente", "caixa", "producao", "separacao", "delivery", "estoque", "financeiro"], target: { turnChecklists: true } },
  { name: "Centro de Atenção", path: "Início › Atenção › Pendências", terms: "pendências por blocos prioridades conferência preparo acerto retorno maquineta equipe agenda tarefa contas vencidas mensagens histórico tentar novamente",
    roles: ["gerente", "atendente", "caixa", "producao", "estoque", "financeiro", "delivery", "separacao"], target: { central: true } },
  { name: "Revisões de cadastro", path: "Gestão › Produtos, Estoque & Custos › Revisões de cadastro",
    terms: "revisar produto buscar produto catálogo lista de preços preços de venda classificação e custo falta preencher campos pendentes custo fonte setor unidade disponibilidade foto selecionar foto trocar foto rascunho preço zerado origem produção própria revenda voltar à fila", roles: manager, target: { productReviews: true }, matriz: true },
  { name: "Acompanhar o pagamento do pedido", path: "Delivery › ficha › Pagamento", terms: "pix caiu pago online pendente cliente receber cobrança saldo",
    roles: ["atendente", "gerente"], target: { page: "delivery" }, matriz: true },
  { name: "Conferir a ficha na etapa Entrega", path: "Delivery › Entrega › Itens do pedido",
    terms: "recolhido expandir itens quantidade conferidos atendimento auditoria nomes retiradas faixa financeira meio de pagamento pix online maquineta dinheiro total ver recebimento saldo recebi e conferi sair",
    roles: ["atendente", "delivery", "caixa", "gerente"], target: { page: "delivery" }, matriz: true },
  { name: "Retomar pagamento após falha de conexão", path: "Caixa › Recebimentos", terms: "rascunho autosave valor forma troco salvo neste aparelho confirmado no servidor pagamento reenvio tentar novamente offline",
    roles: cashRoles, target: { cash: "check" }, matriz: true },
  { name: "Retomar rascunho da Agenda", path: "Gestão › Equipe & Operação › Agenda de Tarefas", terms: "compromisso salvamento local versão conflito editar retomar salvo neste aparelho",
    roles: ["gerente", "atendente", "caixa", "producao", "separacao", "estoque", "financeiro", "delivery"], target: { agenda: true } },
  { name: "Solicitar alteração em preparo", path: "Delivery › Em preparo › Alterações", terms: "trocar pizza sabor corrigir item gerente editar",
    roles: ["atendente", "gerente"], target: { page: "delivery" }, matriz: true },
  { name: "Autorizações pontuais", path: "Histórico e central › Solicitações", terms: "liberar revogar tirar autorização permissão validade ligar desligar",
    roles: manager, target: { central: true } },
  { name: "Colaboradores", path: "Gestão › Equipe & Operação › Usuários e Permissões › Colaboradores", terms: "cadastro pessoa equipe entregador entregadores pin código telefone ativo inativo",
    roles: manager, target: { team: "people" } },
  { name: "Equipamentos do turno", path: "Caixa › Equipamentos ou Gestão › Canais & Estrutura", terms: "maquineta trocar responsável custódia impressão impressoras elgin fila balcão mesas delivery",
    roles: ["gerente", "caixa"], target: { equipment: true }, matriz: true },
  { name: "Escala de colaboradores", path: "Gestão › Equipe & Operação › Escala de Trabalho › Filtros e período", terms: "hoje nome código unidade filtros turno turno atual em andamento expandir recolher manhã tarde noite dia semana mês histórico cobertura disponibilidade substituição conciliar orientação tarefa áudio vídeo entregador entregadores",
    roles: manager, target: { team: "schedule" } },
  { name: "Operação Enxuta / Turno Sozinho", path: "Gestão › Equipe & Operação › Usuários e Permissões › Permissões", terms: "permissões multitarefa multitarefas sozinho autorização função unidade sachê cofre",
    roles: manager, target: { team: "permissions" } },
  { name: "Consultar clientes e pedidos", path: "Caixa › Clientes ou Gestão › Financeiro & Resultados › Clientes", terms: "cadastro telefone endereço contas fiado histórico quitados pdv",
    roles: ["atendente", "caixa", "gerente"], target: { page: "clientes" } },
  { name: "Catálogo Online e APIs", path: "Gestão › Canais & Estrutura › Catálogo Online e APIs", terms: "checkout catálogo pagar online pix cartão whatsapp taxas horário funcionamento atendimento falar com atendente contato ativo cardápio público meus pedidos acompanhamento",
    roles: manager, target: { settings: "catalogo" }, matriz: true },
  { name: "Configurar prazos por etapa e previsão no carrinho", path: "Gestão › Catálogo Online e APIs › Prazos por etapa",
    terms: "previsão prazo tempo aceite confirmação preparo categoria produto separação conferência entrega deslocamento demanda fila cozinha",
    roles: manager, target: { deliveryEstimates: true }, matriz: true },
  { name: "Jornada 360º do pedido", path: "Delivery › Ações do pedido › Entrada ou relógio da ficha",
    terms: "andamento linha do tempo entrada relógio hora tempo decorrido previsão acompanhamento cronômetro etapas preparação prazo setinha recolher voltar recebidos a confirmar outras ações registrar problema cancelamento origem três pontos enviar para prontos pulso guia passo a passo",
    roles: ["gerente", "atendente"], target: { page: "delivery" }, matriz: true },
  { name: "Jornada 360º da comanda", path: "Mesas › comanda › relógio ou checklist da ficha",
    terms: "jornada linha do tempo andamento mesa rodada preparo servido fechamento", roles: ["gerente", "atendente", "caixa"], target: { page: "mesas" } },
  { name: "Jornada 360º no Balcão", path: "Balcão › Ações do pedido › Jornada 360º ou Entrada",
    terms: "jornada linha do tempo andamento balcão venda preparo retirada pagamento", roles: ["gerente", "atendente", "caixa"], target: { page: "presencial" } },
  { name: "Jornada 360º no PDV", path: "PDV › pedido aberto ou Revisar pedido › Jornada 360º",
    terms: "jornada linha do tempo andamento caixa venda preparo retirada pagamento", roles: ["gerente", "atendente", "caixa"], target: { page: "venda" } },
  { name: "Checklists da ficha", path: "Delivery › ficha do pedido › ícone ao lado dos três pontos",
    terms: "jornada checklist integrado checklist da etapa contador marcos concluídos mais ações revisão gerencial pendência ponto etapa aceite preparo conferência antes de sair entrega recebimento retorno acerto",
    roles: ["gerente", "atendente", "caixa"], target: { page: "delivery" }, matriz: true },
  { name: "Editar custo originário do produto", path: "Gestão › Produtos, Estoque & Custos › Lista de preços",
    terms: "fonte origem custo referência gerencial ficha técnica compra rendimento última entrada preço setor matriz filial",
    roles: manager, target: { page: "estoque" } },
  { name: "Conferir recebimento Pix", path: "Caixa › Conferência", terms: "pix caiu banco pendente confirmar recebimento",
    roles: cashRoles, target: { cash: "check" }, matriz: true },
  { name: "Vendas de hoje por setor", path: "Caixa › Vendas de hoje", terms: "faturamento relatório período unidade padaria lanchonete pizzaria conveniência",
    roles: cashRoles, target: { cash: "reports" } },
  { name: "Fundo de troco e numerário", path: "Caixa › Turno", terms: "saldo gaveta dinheiro troco entregador numerário abertura fechamento",
    roles: cashRoles, target: { page: "caixa" }, matriz: true },
  { name: "Vincular maquineta ao entregador", path: "Caixa › Expedição › Antes da saída", terms: "maquininha máquina não aparece aparelho terminal troco",
    roles: cashRoles, target: { cash: "expedition" }, matriz: true },
  { name: "Acompanhar maquinetas no Delivery", path: "Delivery › Menu › Maquinetas", terms: "responsável retirada registrada data hora pedidos vinculados custódia em uso devolução pendente recebimento físico caixa trocar entregador retorno à loja ver saída",
    roles: ["caixa", "gerente"], target: { page: "delivery" }, matriz: true },
  { name: "Turnos e horas dos entregadores", path: "Delivery › Menu › Turnos e horas dos entregadores", terms: "formulário de novo período períodos ativos nova escala exceções e acerto expediente início fim horários fechamento horas",
    roles: manager, target: { page: "delivery" }, matriz: true },
  { name: "Conferir devoluções e estornos", path: "Caixa › Devoluções", terms: "reembolsar cancelar estorno devolver valor",
    roles: cashRoles, target: { cash: "refunds" }, matriz: true },
  { name: "Receber uma conta a prazo", path: "Caixa › Contas dos clientes", terms: "fiado crediário dívida parcela pagar saldo",
    roles: cashRoles, target: { cash: "client-receivables" }, matriz: true },
  { name: "Conferir repasses e pagamentos", path: "Conciliação e repasses", terms: "banco pix depósito cartão taxa relatório financeiro",
    roles: ["financeiro", "gerente", "caixa"], target: { page: "financeiro" } },
  { name: "Ver itens e personalizações", path: "Produção › posto › Item", terms: "cozinha preparo sem cebola receita sabor adicional",
    roles: ["producao"], target: { page: "producao" }, matriz: true },
  { name: "Conferir e liberar pedido", path: "Separação › pedidos", terms: "lacre embalagem conferência item faltando pronto retirada",
    roles: ["separacao", "atendente", "caixa", "gerente"], target: { page: "separacao" }, matriz: true },
  { name: "Acerto compacto do Delivery", path: "Delivery › Acerto", terms: "detalhes recolhido endereço conferido atendimento nomes auditoria itens quantidade faixa financeira meio de pagamento pix online maquineta dinheiro devolução recolher pago a receber entregador caixa registrar volta à loja concluir acerto conferir acerto da entrega recebimento físico apresentar acerto maquineta indisponível rodapé taxa de entrega subtotal total problema no pagamento",
    roles: ["atendente", "caixa", "gerente", "delivery"], target: { page: "delivery" } },
  { name: "Detalhes e histórico do pedido", path: "Delivery › Entrega ou Acerto › Três pontos", terms: "grupo recolhido abrir fechar histórico informações telefone whatsapp máscara valores pagamento ações tentar novamente",
    roles: ["atendente", "caixa", "gerente", "delivery"], target: { page: "delivery" } },
  { name: "Custos fixos, margem mínima e resultados", path: "Gestão › Financeiro & Resultados", terms: "rateio lucro líquido período comparativo custo fixo variável padaria lanchonete pizzaria conveniência consolidado",
    roles: manager, target: { homeManagement: true } },
  { name: "Comissões comerciais", path: "Gestão › Equipe & Operação › Comissionamento", terms: "meta mensal comissão percentual vendedor colaborador setor pagamento devolução",
    roles: manager, target: { homeManagement: true } },
  { name: "Minhas entregas e checklist antes de sair", path: "Minhas entregas › Antes de sair", terms: "rota endereço troco equipamento maquininha maquineta entregador pago online saldo",
    roles: ["delivery", "gerente"], target: { page: "entregas" }, matriz: true },
  { name: "Consultar estoque e disponibilidade", path: "Estoque", terms: "inventário lista de preços acabou item indisponível falta quantidade saldo reposição",
    roles: ["estoque", "atendente", "caixa", "gerente"], target: { page: "estoque" } },
  { name: "Cadastro de itens em três classes", path: "Estoque › Cadastro de itens",
    terms: "fabricação produção própria revenda insumo matéria-prima embalagens sachês vender avulso balcão pdv",
    roles: ["estoque", "gerente"], target: { page: "estoque" } },
  { name: "Saldo físico, entrada de compra e ficha técnica", path: "Estoque › Estoque físico › Saldo e compras",
    terms: "compra última entrada custo rendimento ingredientes quantidade bruta aproveitável ficha técnica saldo negativo baixa automática",
    roles: ["estoque", "gerente"], target: { page: "estoque" } },
  { name: "Bancada e inventário por unidade", path: "Estoque › Estoque físico",
    terms: "contagem inicial frequência dias inventário periódico divergência aprovação recontagem sobra descarte perda perecível",
    roles: ["estoque", "gerente"], target: { page: "estoque" } },
  { name: "Conferir sachês e embalagens em Prontos", path: "Delivery › Prontos",
    terms: "sachês embalagem sacola quantidade ficha técnica liberar entrega retirada balcão",
    roles: ["gerente", "atendente", "separacao"], target: { page: "delivery" }, matriz: true },
  { name: "Preços por unidade e cópia para a Filial", path: "Estoque › Lista de preços",
    terms: "matriz filial consolidado dono comparar copiar preços base opções editar custo por unidade",
    roles: manager, target: { page: "estoque" } },
  { name: "Abrir comanda ou consultar mesa", path: "Mesas", terms: "salão mesa comanda rodada dividir rascunho observação salvo neste aparelho qr cozinha preparo whatsapp",
    roles: ["atendente", "gerente"], target: { page: "mesas" }, matriz: true },
  { name: "Consultar pedido de retirada", path: "Balcão", terms: "presencial retirada balcão pedido pronto pdv",
    roles: ["atendente", "caixa", "gerente"], target: { page: "presencial" }, matriz: true },
  { name: "Consultar encomenda", path: "Encomendas", terms: "agenda entrega horário sinal saldo padaria",
    roles: ["atendente", "gerente"], target: { page: "encomendas" }, matriz: true },
  { name: "Configurar conta recebedora", path: "Gestão › Empresa e recebimentos › Contas bancárias", terms: "pix cnpj banco agência titular destino",
    roles: manager, target: { settings: "banco" } },
  { name: "Configurar formas por canal", path: "Gestão › Empresa e recebimentos › Formas de pagamento", terms: "crédito débito pix dinheiro dividido habilitar pagamento",
    roles: manager, target: { settings: "formas" } },
  { name: "Configurar dados da empresa", path: "Gestão › Empresa e recebimentos › Dados da empresa", terms: "cnpj endereço razão social inscrição comprovante",
    roles: manager, target: { settings: "empresa" } },
  { name: "Implantação e acessos", path: "Gestão › Empresa e recebimentos › Implantação e acessos", terms: "teste ativar pausar pix maquineta whatsapp api fiscal instalação",
    roles: manager, target: { settings: "implantacao" } },
];

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const stop = new Set(["como", "onde", "para", "que", "com", "meu", "minha", "dos", "das", "uma", "vejo"]);
const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !stop.has(word));

export function searchOperationalHelp(query: string, entries: HelpEntry[]) {
  const terms = [...new Set(words(query))];
  if (!terms.length) return [];
  return entries.map((entry) => {
    const title = new Set(words(entry.name));
    const synonyms = new Set(words(entry.terms));
    const score = terms.reduce((sum, term) => sum + (title.has(term) ? 3 : synonyms.has(term) ? 1 : 0), 0);
    return { entry, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, 8).map(({ entry }) => entry);
}
