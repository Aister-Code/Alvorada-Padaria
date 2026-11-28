# Chat nativo Alvorada — DEC-CATALOGO-338

O canal ativo desta implementação é **ERP**. Cliente conversa na Ajuda do cardápio ou em Meus pedidos. Colaboradores autorizados abrem a mesma conversa pelo balão da etapa, do pedido ou pela área Conversas. Não há leitura automática de mensagens enviadas no aplicativo WhatsApp.

## Identidade e atendimento

- Cliente usa seu contexto autenticado do catálogo; conversas de pedido exigem a propriedade desse pedido. Telefones e nomes são informações de contato, não prova de acesso.
- Colaborador exige sessão, unidade, concessão de atendimento de conversas e acesso real ao pedido/posto/designação. Entregador só acessa pedidos próprios. O cadastro preserva o campo técnico whatsappAttendance, exibido como “Atender conversas de clientes”. Não exige número WhatsApp ativo para o chat ERP.
- Ajuda anterior a um pedido é encaminhada ao atendimento autorizado. Pedidos de Balcão/Mesas sem contexto público comprovado não são associados a outro cliente por coincidência de telefone. Uma eventual ponte exige acesso seguro aprovado em uma tarefa própria.
- A responder, Em atendimento e Atendido representam o serviço. Ler uma mensagem confirma somente a sequência apresentada. Ler, abrir e dispensar aviso não encerram o atendimento; nova mensagem do cliente reabre a pendência.

## Texto, áudio e arquivos

Histórico e mensagens têm autoria, sequência e horário do servidor. Repetir um envio com a mesma operação não duplica a mensagem. Erros preservam o rascunho; não há envio simulado nem fila automática de reenvio em outra sessão.

Arquivos suportados: JPEG/PNG/WebP/GIF; áudio WebM/Ogg/MP4/MP3/WAV; vídeo MP4/WebM; PDF. Um anexo por mensagem. Limite de 10 MiB para imagem/áudio/PDF, 25 MiB para vídeo e 120 segundos de gravação na interface. A prévia antecede o envio. Reservas expiram; tamanho, MIME, autor, alvo e acesso são verificados no servidor. Credenciais não entram em URLs. A leitura de mídia ocorre por POST autenticado e sem cache, em vez de um link público reutilizável.

Gravar pelo microfone depende de contexto seguro e permissão do usuário. O preview por IP HTTP pode selecionar um arquivo de áudio, mas o navegador pode bloquear a gravação. [Referência getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).

## Avisos nesta etapa

Com o ERP aberto e conectado, uma chegada gera aviso visual. Pontos/contadores mantêm a pendência acessível; o aviso de chegada pode ser dispensado sem marcar atendimento como concluído. Som é ativado por interação do usuário; vibração é uma melhoria onde houver suporte. Não prometer funcionamento em todos os navegadores. [Referência de vibração](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate).

Avisos com aplicativo fechado ou telefone bloqueado ficam para a etapa de push após HTTPS, conforme escolha humana. Instalar a PWA, por si só, não ativa push. Essa etapa exigirá publicação, service worker com push, assinatura e permissão explícita de notificações. [Referência Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API).

## Transporte local e publicação posterior

O backend de consultas é alcançado pelo proxy canônico /__convex do Vite. A rota privada de mídia /__chat_media encaminha ao HTTP site local, atualmente porta 3211, caminho /chat/media. O navegador do celular usa a origem do ERP, sem tentar acessar o loopback do computador. O contexto público do cliente usa a mesma resolução canônica.

Na publicação HTTPS, configurar o endpoint HTTP site do backend e as origens permitidas de acordo com a implementação HTTP. Se houver proxy de produção, encaminhar a rota de mídia autenticada ao backend, preservando os limites de tamanho e sem registrar o corpo com credenciais. Não habilitar CORS indiscriminado com cookies. Validar texto, upload, leitura privada, gravação e assinaturas antes de disponibilizar aos clientes.

## Caminho futuro para API WhatsApp

O contrato de canal está separado em convex/chat/channelContracts.ts. Somente ERP tem transporte ativo. Uma integração futura deverá ter adaptador próprio, autenticação do webhook, segredo no servidor, idempotência pelo identificador do provedor e vínculo verificado do contato ao atendimento. Não converter automaticamente a identidade de uma sessão pública em identidade WhatsApp só pelo número informado.

O evento vindo do provedor deve alimentar as mesmas regras de acesso, histórico e alertas; a confirmação “enviada/entregue/lida” deverá refletir fatos confirmados pelo provedor. Instalar a API, configurar telefone e credenciais, criar assinaturas push e publicar HTTPS não fazem parte desta tarefa.
