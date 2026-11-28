# DEC-CATALOGO-331 — título seletor, WhatsApp e avisos por fila

Data: 10/10/2026. Decisões usadas: DEC-CATALOGO-331 (proposta de oito itens aprovada e complemento explícito das cestinhas), DEC-CATALOGO-330 (régua, retorno, fontes e altura útil) e DEC-CATALOGO-328 (principal e dock preservados).

## Entrega sequencial

1. Removido StaffActions automático do cabeçalho operacional canônico. Funções e Compartilhar continuam no DashboardHeader da principal autorizada; Cardápio → Ver cardápio continua sendo o caminho de preview local. A remoção alcança Delivery, Entregas, PDV, Presencial, Caixa, Produção, Separação/conferência, Estoque, Clientes, Usuários, WhatsApp manual, Agenda, Central e Pendências por área, incluindo cabeçalhos internos que reutilizam o mesmo componente. Comandos específicos foram preservados.
2. WhatsAppAuthorizedAction respeita autorização de atendimento e número ativo. Integrado aos cabeçalhos de recepção Delivery, Entregas/expedição e Presencial. Cliente com telefone válido abre wa.me em nova aba; desktop sem cliente abre Web; mobile sem cliente abre o painel manual existente. O número ativo não troca a conta do aplicativo WhatsApp. Presencial e detalhe financeiro não expõem telefone no contrato: usam o canal manual/Web, sem inferir números.
3. OperationalQueuePicker canônico substitui faixas equivalentes. Delivery agrupa Etapas, Setor e Consultas; Entregas usa etapas da entrega; Presencial mantém Balcão, Mesas e Histórico. Mobile usa painel inferior e desktop menu ancorado, com foco restaurado ao fechar. Filtros próprios de Produção, Separação e Caixa continuam. Histórico sem contagem disponível não mostra carregamento permanente.
4. Sinal laranja e Novo vêm de fatos reais do ERP e recibos persistentes por colaborador/unidade/contexto/fila/entidade/revisão. Abrir o menu não registra consulta nem muda pedidos. Na recepção, consulta registrada dentro do detalhe realmente apresentado; listas de entrega, financeiro, presencial e separação usam tokens das páginas apresentadas. Cestinhas pendentes participam da Separação. Atualização concorrente não é reconhecida por uma revisão antiga. Falha de apresentação do detalhe ou aba oculta não reconhece consulta. Snapshot lê recibos indexados de chaves atuais, sem percorrer recibos históricos acumulados.
5. Conferidos dia/noite, P/M/G, foco, permissões, sessão, paginação, build, TypeScript, lint, guards e implantação exclusivamente local.

## Validações

- Cabeçalho/StaffActions/WhatsApp: 35 testes passaram.
- Recepção e sequência: 27 testes passaram, incluindo fixture Convex real em memória. Após mover o recibo para a árvore do detalhe, os 22 testes de recepção passaram novamente.
- Entregas, financeiro e Presencial: 60 testes passaram, incluindo falha do histórico financeiro sem reconhecimento do detalhe.
- Picker: 6 testes passaram, incluindo mobile/desktop, Escape/foco, contagens, novidade e ausência de troca automática.
- Backend e hooks novos: 14 testes passaram, incluindo 104 pedidos através da página nativa de 100, consulta parcial, identidade/unidade, credencial revogada, revisão concorrente, cliente HTTP via URL LAN do provider e fontes catálogo/PDV/cestinhas.
- São 142 verificações nessas áreas aprovadas. Trabalho de Produção/Separação: 16 passaram e um teste antigo de timeline falhou.
- Regressão backend afetada: 195 passaram e quatro falharam. As quatro falhas foram reproduzidas com fontes virtuais sem os metadados novos cujos SHA-256 coincidem exatamente com a captura inicial de tracking e presencialPreparation. O teste de Produção também falhou ao usar as fontes iniciais verificadas de preparation/tracking/presencialPreparation. Os cinco erros são anteriores aos avisos: expectativas de etapas/timeline e autorização legada de reenviar produção. Nenhum teste protegido foi modificado para ocultar essas falhas. A suíte ampla não está integralmente aprovada.
- ESLint dos arquivos alterados passou; TypeScript tsc -b passou; build Vite passou. Avisos existentes de chunk grande/anotações de dependência permanecem.
- npm run guard:all passou (baseline, contrato, decisões, copy, escopo, protegidos, staging, fonte física e primitivos). Como npm não está no PATH do runtime, launcher externo encaminha aos scripts originais pelo pnpm instalado, com instalação automática desativada; nenhum guard/configuração do projeto foi alterado.

## Conferência visual

Fixture externa usa páginas/componentes reais, tokens extraídos da fonte atual, transporte Convex fictício bloqueado e pedidos fictícios. Sem login real, aceite ou envio de mensagens.

- Delivery: 320 × 740, dia/noite × P/M/G, oito destinos, um WhatsApp, zero sobreposição/overflow horizontal, root até 740 px e painel inferior até a base.
- Delivery: 360 × 800 dia/G e 1280 × 800 dia/noite/G. Desktop usa menu ancorado dentro da viewport e WhatsApp Web.
- Presencial: 320 × 740 noite/G e 360 × 800 dia/G. Em 320 px, comandos WhatsApp/PDV reorganizam-se em uma segunda linha dentro do cabeçalho para conservar o título inteiro; em 360 px ficam na mesma linha. Mesmo mecanismo flex-wrap da DEC330, sem abreviação, redução de fonte ou troca de comando.
- Conferência visual cobre os componentes comuns e essas páginas com dados fictícios. Não afirma sessão visual real em todas as funções nem leitura de mensagens WhatsApp externas.

## Preview local e limites

Funções/schema disponibilizados no backend local já ativo em 127.0.0.1:3210, com codegen desativado. Criados somente os índices de recibos. Consulta à nova função com credencial fictícia inválida confirmou client_unauthenticated, sem ler dados privados. CLI retirou automaticamente a linha de implantação de .env.local; o efeito colateral foi revertido byte a byte, comprovado contra o hash protegido anterior. URLs, configuração, generated, usuários e PINs preservados.

Sem API WhatsApp, o sinal identifica atualizações do ERP. Histórico/Finalizados não geram novidades persistentes; cancelamentos que saem das filas ativas conservam o aviso temporário existente. Nenhuma troca automática de tela ou estado comercial. Sem publicação HTTPS, staging, commit ou push.

## Auditoria e evidências

Contrato de 42 arquivos. Captura inicial: 1301 entradas anteriores; complemento autorizado preservou essa evidência inicial mesmo após nova captura canônica do contrato. Auditoria independente contra o início: nenhum arquivo alterado fora de allowed_files, nenhum protegido alterado, staging vazio, HEAD/branch preservados. Configuração local coincide com o hash protegido anterior.

Evidências em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa331/: initial-baseline.json, scope-audit.json, visual-measurements.json, delivery-day-G-360.png, delivery-night-G-320.png, backend-without-notices-*.json, work-without-notices-*.json, local-backend-update.log, fixture/ e build/.
