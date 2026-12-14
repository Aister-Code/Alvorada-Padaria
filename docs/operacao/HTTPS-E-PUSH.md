# HTTPS e notificações de entrega — preparação local

DEC-CATALOGO-390, 19/10/2026. O usuário determinou manter a comunicação externa em espera até finalizar os detalhes do sistema, para preservar a franquia gratuita. Nenhum projeto hospedado, túnel, domínio, certificado de confiança, regra de firewall ou envio a serviço push foi ativado nesta tarefa.

## O que está preparado

- Ao encaminhar um pedido liberado ao entregador escolhido, o backend cria um aviso interno durável. A escolha em Prontos, sozinha, não envia aviso nem inicia o prazo.
- Cinco minutos após o encaminhamento, se o destinatário atual ainda não confirmou o recebimento físico, surge a pendência na Central Administrativa da gerência da unidade. Ciência desse aviso não confirma recebimento, não registra saída e não resolve o pedido.
- A confirmação do recebimento encerra a pendência. Troca de entregador, cancelamento ou revisão de conteúdo invalidam o aviso anterior. A regra considera o mesmo conteúdo e destinatário protegidos pelo recebimento atual.
- O envio push fica desligado por padrão. Falha ou ausência de push não impede a pendência interna. Somente aparelhos inscritos pelo próprio operador e vinculados à sessão vigente podem receber. Antes de cada tentativa são conferidos sessão, papel/função, unidade, atividade, destinatário e liberação do pedido.
- Há tentativas limitadas, expiração e deduplicação. O estado sent significa aceitação pelo serviço de push; não comprova exibição, vibração ou recebimento físico.
- O menu do próprio perfil contém Notificações de entrega para quem já é elegível. Ativar exige ação explícita no aparelho. A preferência Solicitar vibração inicia ligada; o sistema pede um padrão curto na notificação, quando suportado. Não força som/vibração, Não Perturbe, economia de bateria ou preferências do sistema operacional.
- O toque abre somente uma rota local protegida, com login e autorização atual. Os botões Conferido e recebido e Sair para entrega continuam dentro do sistema. O aviso bloqueado contém somente a identificação operacional do pedido, sem nome, endereço, telefone ou valores do cliente.

## Por que o endereço atual ainda não ativa push no celular

O endereço da LAN está em HTTP. No celular, esse IP não é localhost e não fornece o contexto seguro exigido pelo navegador. Não habilitar flags de navegador nem ignorar advertência de certificado. Além disso, o backend local precisa estar acessível quando o entregador estiver fora do Wi-Fi para abrir o pedido e confirmar suas ações. Push não transforma o backend local em um serviço acessível externamente.

Foi verificado que os serviços locais usam 5173 (Vite), 3210 (Convex) e 3211 (HTTP/mídia). Não havia listener HTTPS nas portas 443/8443 nem Caddy/mkcert/cloudflared/openssl disponíveis no PATH na verificação. Não foi instalado nenhum deles.

## Caminho sem comprar domínio, no momento oportuno

Um endereço fornecido pela hospedagem, como um subdomínio pages.dev, permite planejar HTTPS sem adquirir domínio próprio. Cloudflare Pages oferece plano gratuito com limites; a documentação registra 500 builds mensais e até 20.000 arquivos por projeto no plano Free. O backend é uma despesa/franquia separada: precisa de um destino HTTPS compatível com as APIs e WebSocket do Convex. O projeto gratuito já existente/em espera deve ser avaliado primeiro, sem criar outro ou ativar tráfego automaticamente.

Não há garantia de uso gratuito ilimitado para a solução inteira. Publicar o frontend não hospeda o backend local; notificações, funções, banco, tráfego e mídia precisam caber nas franquias efetivas no momento da instalação. O tamanho atual dos arquivos também precisa respeitar o limite da hospedagem.

Quick Tunnels gratuitos podem servir para testes futuros autorizados, mas têm limitações e endereço temporário. Não são a configuração definitiva recomendada para a padaria: inscrições push são vinculadas à origem e precisariam ser refeitas se o endereço mudar. Não foi iniciado túnel nesta tarefa.

Fontes oficiais verificadas em 19/10/2026: [limites de Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) e [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Alternativa com servidor próprio e hostname

O template scripts/https/Caddyfile.example prepara frontend estático, proxy HTTP/WebSocket /__convex e proxy de mídia. Caddy pode administrar certificados automaticamente quando o hostname e os requisitos de rede estiverem atendidos. O certificado pode ser gratuito; isso não fornece gratuitamente o hostname, a conectividade ou a hospedagem.

Antes de usar o template: definir ERP_HOST e ERP_DIST, validar a configuração com Caddy, confirmar DNS/conectividade e construir o frontend com VITE_CONVEX_URL=/__convex. O navegador passa a usar o mesmo HTTPS da página para o backend, inclusive WebSocket. O template não publica Vite, dashboard/admin do Convex nem arquivos privados. Não colocar .env, banco SQLite, backups ou chaves dentro de dist. A porta local do backend não precisa virar uma porta pública direta.

Fonte: [HTTPS automático do Caddy](https://caddyserver.com/docs/automatic-https). O template foi preparado, mas não executado nem validado por um binário Caddy instalado nesta máquina.

## Ativação futura do push

1. Confirmar o endereço HTTPS definitivo e a disponibilidade do backend no celular, inclusive fora da LAN. Manter login, unidade e autorizações atuais.
2. Gerar uma única dupla VAPID com a biblioteca web-push. Guardar a chave privada somente no ambiente do backend, sem logs, commits ou variáveis VITE_. Registrar um contato válido como subject VAPID.
3. Configurar no backend DELIVERY_PUSH_ORIGIN (somente a origem HTTPS, sem barra final), DELIVERY_PUSH_VAPID_PUBLIC_KEY, DELIVERY_PUSH_VAPID_PRIVATE_KEY e DELIVERY_PUSH_VAPID_SUBJECT. Somente após validar os requisitos, configurar DELIVERY_PUSH_ENABLED=true. Ausência de qualquer requisito conserva a comunicação em espera.
4. No aparelho do entregador ou gerente, entrar com seu próprio perfil e abrir Menu → Notificações de entrega → Ativar notificações neste aparelho. No iPhone, adicionar à Tela de Início e abrir pelo ícone antes de permitir notificações. Repetir o opt-in após troca de conta/sessão quando necessário.
5. Validar num pedido de teste identificado: aviso após encaminhar, abertura autenticada, recebimento físico, saída independente, pendência da gerência após cinco minutos, revogação e vibração com tela bloqueada. Não confundir resposta HTTP do provedor com entrega ao aparelho. Validar modelos reais Android/iPhone e suas configurações de bloqueio/bateria/Foco.

Diagnóstico local sem alterações: node scripts/https/diagnose.mjs. Ele informa apenas presença de requisitos no processo atual; não consulta nem comprova variáveis do backend remoto.

Fontes: [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [notificação e vibração](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification), [Web Push no iPhone/iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) e [biblioteca web-push](https://github.com/web-push-libs/web-push).
