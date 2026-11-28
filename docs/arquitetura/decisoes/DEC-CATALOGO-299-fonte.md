# DEC-CATALOGO-299 — Centro de Atenção no padrão atual de tela

Status: approved_later. Fonte: conversa local de 2026-10-08.

Pedido literal: “faça as telas padrao, pois a deconferencia do genrente nao esta de acordo com o nosso conceito atual de cabecalho tela e back. qq duvida envie aqui”. Esclarecimento literal à pergunta sobre a tela: “centro de atencap apenas”.

Escopo apenas Centro de Atenção. Ele usa atualmente OperationalDialog, enquanto Agenda e demais páginas usam OperationalReadingSurface, contêiner h-svh flex-col com corpo rolável e OperationalPageHeader com HeaderSurfaceBackButton. Fontes de código: src/pages/dashboard/page.tsx (ramo Agenda), OperationalPageHeader.tsx, OperationalReadingSurface.tsx, HeaderSurfaceBackButton.tsx. DEC-263/273 documentam navegação mobile, acesso único do Centro de Atenção pelo cabeçalho e preservação de ações. Este pedido posterior aprova trocar apenas apresentação sobreposta por tela inteira com título Centro de Atenção, unidade e Voltar ao Centro de Operações. Sem copiar markup de header nem criar variante de botão.

Ao abrir pelo acesso existente, mostrar a página canônica; ao Voltar, retornar ao Dashboard. Preservar sessão, unidade, permissões, loading, ações de PIN, agrupamento/filtros/edição de produtos e escala/leitura. Corpo próprio rolável e max-w-2xl canônico, sem diálogo sobreposto nem rolagem horizontal móvel. Fechamento fica indisponível durante ação de PIN como no fluxo anterior. Não alterar outras telas nem backend de acesso/PIN. Testar navegação/papel/busy, reuso canônico e visual no celular/desktop; lint/tipagem/build/guard:all. Sem staging/commit/push.


## Implementação e validação — 2026-10-08

AttentionCenterPanel passou a compor OperationalReadingSurface e OperationalPageHeader; Dashboard seleciona esse ramo como página após os hooks. Acesso existente e retorno ao Centro de Operações preservados. Nenhum primitivo canônico nem outra tela alterados. Testes verificaram papel/credencial, header/unidade/main sem dialog, retorno e bloqueio do Voltar durante aprovação de PIN. Navegação integrada do Dashboard passou.

QA no browser em prévia isolada5175, importando os componentes reais e usando transporte/sessão fictícios sem tocar usuários ou sessões do banco:390x844 e1280x900, sem overflow horizontal. No celular: filtro Volumes, edição na própria linha, Cancelar e Voltar ao Centro de Operações, reabertura. Cabeçalho único e corpo rolável confirmados. Capturas em C:/Users/aiste/AppData/Local/Temp/alvorada-299-proof/centro-atencao-mobile-teste.png e centro-atencao-desktop-teste.png, rotuladas como dados de teste. 93 testes, ESLint, tipagem, build e guard:all passaram. Prévia e tab de teste encerradas ao final; viewport restaurado. Sem staging/commit/push.
