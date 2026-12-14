# DEC-CATALOGO-256 — cabeçalho, menu e identificação visual de unidade

Status: approved_later. Fonte: pedidos literais nesta conversa em 06/10/2026, após DEC-CATALOGO-255.

## Aprovação e complemento

> orimo, proximo passo implemente

A primeira pendência do checklist por setores é 1.3 — cabeçalho e menu; a execução foi comunicada e o usuário complementou:

> excelente, inclusive transfira o modo para dentro do menu tres listras e substitua pelo icone de matriz, removendo as palavras matriz onde for elegivel pelo icone, para evitar redundancia. masntenha o padrao de cards conforme o cardapio, inclusive o modo e outros elegiveis.
> as cores do cabelcalho em oliva e as demais hierarquias conforme o cardapio, vamos manter o padrao. liste e implemente

## Escopo executável

1. Cabeçalho do gerente/equipe: mesma marca e colaborador/perfil; oliva #515735, borda #444a2f e texto #f7c6a8 do cabeçalho de src/pages/catalog/page.tsx. Mover modo claro/escuro para dentro do menu existente. Substituir seu lugar pelo indicador informativo de unidade, reutilizando Warehouse já usado em Trocar unidade; distinguir Matriz/Filial por nome acessível e tooltip, sem simular troca de unidade. Manter menu de três listras.
2. Menu compartilhado: mesmos itens, callbacks, contexto, saúde e permissões. Cards claros/escuros, bordas, sombra, tokens de leitura e divisórias do Cardápio; aparência em seu card, zoom com TextScaleSelector canônico e modos operacionais com CatalogChoiceMarker. Fechar por Escape/fora e devolver foco ao acionador. Reutilizar primitivas Radix já usadas no projeto para posicionamento, rolagem e foco. Não implementar ações marcadas em breve.
3. Ajuda existente: preservar copy e elegibilidade por perfil. Superfície/fechamento/tokens canônicos com área rolável, sobreposição e foco; não acrescentar contatos ou integração.
4. Identificações redundantes de unidade em cabeçalhos: Presencial, Delivery, Produção/Separação, Pedidos interno, Clientes e Usuários. Reutilizar indicador único e cabeçalho operacional oliva nos cabeçalhos de página, incluindo Lista de preços e Estoque para manter familiaridade. Preservar fonte real da unidade e títulos das páginas; remover apenas sufixo visual Matriz. Não alterar campos da base nem informações de unidade necessárias nos filtros, configurações comerciais ou revisão do pedido do cliente. No cabeçalho legado de recepção, apenas transferir tema ao menu e usar indicador no lugar, sem reescrever sua operação.
5. Reúso sem regressão: CatalogReadingSurface aceita fator opcional; default normal fica igual. Exportar TextScaleSelector, ThemeModeSelector e HeaderSurfaceCloseButton mantendo estilos/defaults do Cardápio. Escala operacional conserva fatores 0,94/1/1,08 e valores small/normal/large já definidos em dashboard/page.tsx. AlvoradaLogo recebe superfície oliva opcional para usar o ativo claro já existente; default continua respeitando tema.

Fontes verificáveis: checklist 1.3 e 2.1–2.6; DEC-CATALOGO-253/255; src/pages/dashboard/_components/DashboardHeader.tsx, DashboardMenu.tsx e DashboardHelpPanel.tsx (ações existentes); src/pages/catalog/page.tsx (cabeçalho, CatalogHelpSheet, seletores e fechamento); src/pages/presencial/page.tsx, catalog-reception/page.tsx, production/CatalogWorkPanel.tsx, whatsapp/CatalogReceptionPanel.tsx, clientes/page.tsx e dashboard/usuarios/page.tsx (identificação visual da unidade); src/components/branding/AlvoradaLogo.tsx (ativos existentes).

## Preservação e validação

Contrato header-menu-unit-256; baseline anterior %TEMP%/alvorada-header256-before.json. Somente allowed_files. Nenhuma alteração de backend, permissões, sessões, unidade selecionada, dados, configuração comercial, ordem/indicadores dos dez atalhos ou fluxo de pedidos/pagamentos. Sem staging, commit ou push. Registrar testes, build, lint, guard e QA ao concluir.

## Entrega e evidências — 06/10/2026

1. Implementado o checkpoint 1.3. Indicador Warehouse único com identificação acessível/tooltip de unidade; cabeçalho e marca sobre oliva, aparência dentro do menu, zoom com fatores originais, seleções operacionais canônicas e menu sempre de três listras. Cards e Ajuda reutilizam tokens e controles do Cardápio, com rolagem, Escape/fechamento e foco.
2. Cabeçalho operacional compartilhado em Presencial, Delivery, Produção/Separação, Pedidos interno, Clientes, Usuários, Estoque e Lista de preços. No cabeçalho legado, apenas tema foi transferido ao menu e substituído pelo indicador de sua unidade original. Nomes de unidade necessários em filtros/configuração/revisão foram preservados. As ações se acomodam em outra linha quando necessário para evitar partir palavras do título em telas estreitas.
3. Testes: 14 arquivos / 194 casos exercitados; 193 casos aprovados após repetir o arquivo do menu com clique externo realista. Há uma divergência em um teste protegido de catalog-reception/page.test.tsx: espera o título anterior “Separação · Matriz”, substituído pelo título “Separação” com indicador de unidade. Seu simulador também não contempla a consulta da fila presencial; não alterar o fluxo para satisfazer o simulador. A execução isolada desse caso contra as fontes anteriores da baseline aprovou (1 passou / 15 não selecionados). Esse teste requer futura atualização de expectativa/fixture em contrato que autorize o arquivo; ele permanece intacto nesta entrega. Fontes temporárias e logs: %TEMP%/alvorada-header256-tests.log, alvorada-header256-menu-retest.log e alvorada-header256-baseline-tests.log.
4. Build (TypeScript + Vite) e lint aprovados. Avisos de anotação em Zod e tamanho do bundle já existentes permanecem. Guard completo aprovado: contrato, DEC ativos, baseline, escopo, arquivos protegidos, staging vazio, fonte física do Cardápio e marcador canônico.
5. Preservação: hashes de 1.313 arquivos protegidos e duas configurações locais iguais à baseline; HEAD/branch mantidos, sem staging. Comparação por AST confirmou argumentos/calls de useQuery/useMutation/usePaginatedQuery/useOperatorAccess iguais em todas as oito telas com cabeçalho compartilhado.
6. QA na sessão real existente do gerente, sem novos logins nem alteração de dados/preferências. Viewport efetivo 319 × 694: cabeçalho oliva rgb(81,87,53), unidade Matriz, menu Aparência/zoom, recolhimento por Escape e Ajuda com sobreposição. Presencial sem overflow horizontal; Delivery mantém título legível. Ambos os previews 127.0.0.1:5173 e 192.168.1.26:5174 servem os módulos novos com HTTP 200. Não declarar validação em um celular físico nem em um viewport desktop maior do que o observado.
7. Evidências visuais finais: C:/Users/aiste/AppData/Local/Temp/alvorada-header256-menu.png e C:/Users/aiste/AppData/Local/Temp/alvorada-header256-help.png. Próximo checkpoint do gerente: 1.4; a revisão das demais superfícies de cada setor e a implementação financeira continuam no checklist existente.
