# DEC-CATALOGO-390 — Push operacional e pendência de recebimento

Status: approved_later. Data: 19/10/2026.

## Fonte humana

Proposta desta conversa aprovada: botão “Ativar notificações neste aparelho”; aviso ao entregador escolhido após Encaminhar à entrega; mensagem discreta sem dados do cliente; toque abre pedido com login e permissões atuais; Conferido e recebido e Sair para entrega continuam ações independentes dentro do sistema; pendência à gerência após prazo definido; associação do aparelho ao operador/unidade/sessão; revogação no logout/troca/perda de acesso; HTTPS e permissão do aparelho necessários.

Pedido explícito: “Aprovado, implemente as notificações push para os entregadores e o aviso de pendência à gerência, dia e noite, mantendo as permissões e confirmações atuais. Verifique também o necessário para habilitar o HTTPS. obs.: aviso vibracional esta ativado tbm, nesse caso?”

Respostas explícitas de esclarecimento: prazo “5 minutos”; HTTPS: “ainda nao, inclusive eu havia pedido orientacao para fazer gratuito e jah havia colocado a comunicacao em stand by para o momento oportuno, qndo finalizar os detalhes do sistema, para nao diminuir o saldo de uso gratuito da pagina”. Portanto implementar e validar localmente, preparar configuração/documentação, conservar envio externo desligado por padrão. Não publicar/tunelar/expor portas, contratar domínio, consumir serviços hospedados, instalar certificados de confiança ou pedir permissão no aparelho em nome do usuário.

## Fontes locais verificadas

- operations/fulfillment.ts:changeConference persiste release e chama assignPeriodCourier; operations/dispatch.ts:handoff/confirmReceipt validam conteúdo, conferência, destinatário e autoria/horário; dispatch.change conserva autorização de designação, saída, unidade e idempotência. Integração deve disparar apenas depois da liberação e da designação válida, incluindo catálogo, presencial e encomendas elegíveis, e invalidar destinatários antigos em troca/cancelamento/correção.
- auth/sessionUtils.ts:resolveOperatorSession e auth/sessions.ts:revoke/expire definem sessão de 12 h, revogação, atividade, authVersion, papel e unidade. Associação push deve obedecer a esses critérios antes de cada envio e consulta. Endpoint, chaves e credenciais não são públicos.
- administration/central.ts:entries/notificationSnapshot/summary e contracts.ts são a fonte do aviso interno à gerência. Adicionar pendência derivada do recebimento físico atual, após 300000 ms; ciência do aviso não resolve recebimento nem altera estado do pedido. Usar os controles e superfícies canônicos existentes para dia/noite. Nenhum novo poder de movimentar/receber em nome de outro operador.
- DashboardMenu.tsx e componentes canônicos Button/Switch/OperationalReadingSurface oferecem entrada de configuração no próprio perfil. Push é opção do aparelho; vibração solicitada por padrão, com controle de preferência e limitação explícita da plataforma. Textos de estado devem refletir HTTPS/serviço em espera/permissão negada/suporte ausente, sem alegar ativação inexistente.
- public/alvorada-sw.js e manifest.webmanifest atuais são do cardápio (scope /catalogo), sem push. Criar worker/manifest operacional próprio para /, sem cache de pedidos/credenciais, mantendo o worker específico do cardápio. URL de notificação fixa e local, sem credenciais, validada por sessão no destino. Nunca oferecer recebimento/saída pelo aviso na tela bloqueada.
- components/providers/convexUrl.ts e vite.config.ts já possuem proxy local /__convex e mídia. Preparar acesso HTTPS com proxy e WebSocket sem conteúdo misto, sem ativar hospedagem. Não modificar ambiente/configuração privada nem permissões de rede. Não usar certificado inválido ou instruir a ignorar proteção do navegador.

## Referências técnicas primárias

- https://developer.mozilla.org/en-US/docs/Web/API/Push_API — service worker, inscrição e endpoints secretos.
- https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification — vibrate/silent e ações, sujeitas à plataforma.
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ — instalação na Tela de Início, permissão e Foco.
- https://github.com/web-push-libs/web-push — transporte Node, VAPID e criptografia padrão; usar dependência publicada, sem criptografia própria.
- https://docs.convex.dev/scheduling/scheduled-functions — jobs internos duráveis, isolados de confirmações físicas; falha de push não pode reverter o encaminhamento.

## Regras de implementação e prova

Fila durável com deduplicação por recebimento atual, tentativas limitadas e expiração; revalidar papel, unidade, sessão, destinatário, liberação e recebimento antes de enviar/escalar. Endpoints HTTPS de serviços conhecidos, sem URLs arbitrárias ou redirecionamento para rede local. Falha/ausência de push não elimina aviso interno. Chaves privadas somente em ambiente do backend, nunca no cliente, no diff ou nos logs. Acrescentar schema de notificações sem modificar tabelas operacionais antigas. Testar com transporte simulado: nenhum push a terceiros nem alteração de pedidos reais. Backup e deploy somente local, comunicação externa preservada em espera. Build, lint, testes relevantes, verificação visual, guard:all, sem staging/commit/push.
