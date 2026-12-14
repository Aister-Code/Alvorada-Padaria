# DEC-CATALOGO-383 — Conversas, saúde recolhida e aparência compartilhada

Status: approved_later.

## Aprovação humana verificável

Em 19/10/2026, nesta conversa, o usuário aprovou: “Aprovado, implemente as cores das conversas, a saúde do sistema retraída e o padrão de aparência e zoom do meu perfil em todos os elegíveis, nos modos dia e noite, mantendo as autorizações atuais.”

Proposta aprovada: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/conversas-proposta.html.
SHA-256: c8f0b006457035f714d3b1c1ae78a6e6679bafd3bb3613781bad313427176ab2.
Evidência do problema: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-2f5f0ce5-555e-4325-878a-b3e51461bcac.jpg.

## Decisão aprovada

1. Conversas nativas: Não iniciada em tom neutro; A responder em laranja; Em atendimento em azul; Atendido em verde. Cor discreta no ícone e estado, acompanhada de texto. Mensagem recebida não lida tem sinal próprio; atendimento ativo não deve aparentar, por si só, uma nova mensagem.
2. Exibir o nome de quem efetivamente enviou a última resposta e se o cliente já a visualizou. Usar mensagem e recibos reais; não confundir responsável pelo atendimento com autor da resposta. Não presumir leitura por abrir uma lista, por responder ou por concluir atendimento.
3. Saúde do sistema começa recolhida a cada abertura do menu e expande apenas por ação do usuário. Preservar indicador, informações e restrições de visibilidade existentes, sem recolhimento automático durante a leitura.
4. Reutilizar o formato canônico do menu do perfil para Aparência e Zoom da tela: mesmos ícones, seletores, estados acessíveis e fatores existentes. Aplicar aos locais elegíveis de configuração, inclusive Ajuda do catálogo, acesso e administração e cabeçalhos operacionais; preferência operacional por usuário preservada entre telas. Não inserir controles de configuração redundantes em cada formulário ou diálogo; suas superfícies acompanham a preferência correspondente.
5. Claro e Noite, tamanhos existentes, desktop e mobile; manter permissões, funções operacionais, sessões, vínculos entre cliente e pedido e gates existentes. Conversas externas e mensagens administrativas conservam seus contratos próprios.

## Fontes técnicas

- DEC-CATALOGO-256: menu operacional e seletores canônicos do catálogo.
- DEC-CATALOGO-338: chat nativo, autorização por contexto/pedido, mensagens e recibos.
- convex/chat/native.ts e nativeContracts.ts: threadView, autor da mensagem, customerUnread e markRead.
- src/pages/catalog/_components/OperationalOrderContact.tsx e OperationalStageConversations.tsx: acesso e estados nas filas.
- src/pages/dashboard/_components/DashboardMenu.tsx: formato aprovado e abertura automática de saúde.
- src/pages/catalog/page.tsx: ThemeModeSelector, TextScaleSelector e superfícies de leitura.
- Linha de base e cópias anteriores em qa383/before e source-before.json no diretório de evidências desta conversa.

Sem staging, commit, push ou publicação externa. Validação funcional isolada não opera pedidos, mensagens ou permissões reais.
