# DEC-CATALOGO-338 — Chat nativo do ERP

Status: approved_later. Data: 12/10/2026. Fonte: conversa local desta tarefa e auditoria dos arquivos citados abaixo.

## Direção humana e esclarecimentos

O usuário esclareceu: “as conversas sao pelo proprio erp, apenas deixe o caminho para caso futuramente utilize api do whats, mas a principio usaremos o chat do proprio erp - com alertas e tudo conforme as comunicacoes do whatsapp. inclusive pode copiar as funcoes basicas de conversas e envio de audio e midia do whatsapp (...) verifique e comunique qq duvida antes de implementar aqui”. A implementação anterior havia sido autorizada por “implemente informando cada etapa concluida”.

A auditoria foi comunicada: chat legado parcial/demonstrativo, área atual ManualWhatsAppPanel, áudio/mídia sem envio real e cliente público sem chat conectado. Duas dúvidas foram apresentadas antes de qualquer implementação nativa.

Respostas humanas: “na ajuda e em meus pedidos, porem deve haveer um alerta na tela e sonoro/vibracional qndo houver instalado no celular tbm, pois nem sempre o cliente vai ficar no app da alvorada”; e “Com ERP aberto, alerta persistente até atendimento; push após HTTPS (recomendado)”.

Esta direção substitui o destino WhatsApp externo do ícone de conversa da DEC-337, preservando seus demais pontos visuais. O canal nativo é ERP, sem integração ou envio automático ao WhatsApp. Preparar a interface técnica e documentar a conexão futura da API; não configurar uma API ou credenciais agora. Push com aplicativo fechado/telefone bloqueado é etapa posterior à publicação HTTPS, não prometido como funcional nesta etapa.

## Execução aprovada

1. Cliente abre chat na Ajuda e em Meus pedidos. Reutilizar a credencial/contexto público do catálogo e comprovar propriedade do pedido no servidor. Nome/celular necessários antes da primeira conversa podem ser coletados pelo padrão do cadastro já existente, preservando perfil/endereço. Identidade da conversa é contexto e pedido, nunca apenas telefone. Pedidos presenciais sem contexto público comprovado não ganham ponte de acesso inferida pelo número.

2. Persistência nativa separada do legado WhatsApp, com canal ERP explícito, mensagens bidirecionais de texto, histórico paginado, horário e confirmações reais. Envios idempotentes, falhas mantêm rascunho e não mostram sucesso simulado. Leitura confirma somente sequência efetivamente apresentada, sem apagar chegada concorrente. A responder/Em atendimento/Atendido permanecem distintos da leitura; nova mensagem do cliente reabre a pendência. Estados e autoria verificados no servidor.

3. Ícones canônicos por etapa e por pedido abrem chat ERP. Lista de nomes e chevrons mantém recorte real de fila/unidade/posto/designação; entregador apenas pedidos próprios. Permissão do gerente de acompanhar conversas é preservada pelo campo técnico existente whatsappAttendance, agora identificado no cadastro como atendimento de conversas de clientes; sem depender de número WhatsApp ativo para o canal ERP. Não conceder novas permissões a usuários existentes. Diretório agrupa contextos autorizados, sem juntar telefones autodeclarados.

4. Áudio gravado de fato, prévia/reprodução, cancelar e enviar; arquivos de imagem, áudio, vídeo e PDF, com prévia antes de Enviar. Captura pede permissão de microfone somente pela ação do usuário, libera tracks ao fechar/cancelar e respeita contexto seguro. No preview HTTP de IP, oferecer arquivo de áudio quando gravação não é permitida. Limites operacionais: 10 MiB para imagem/áudio/PDF, 25 MiB para vídeo, 120 segundos de gravação da interface. MIME permitido e tamanho real verificados no servidor, reserva de upload vinculada a autor/conversa e expiração. Um anexo por mensagem. Não aceitar URL arbitrária nem expor arquivos privados em links com credenciais. Leitura de bytes por rota HTTP autorizada, sem cache e nosniff; credencial no corpo da requisição. Nenhum upload real de arquivos do usuário durante testes.

5. Alertas reais de nova mensagem com ERP aberto, ponto/contador e aviso persistente até atendimento. Som e vibração quando suportados, após interação/ativação do usuário, sem prometer suporte universal. Cliente vê resposta recebida; colaborador vê somente conversas autorizadas. Reutilizar DNA visual/canônicos, escala P/M/G, modos dia/noite, tela cheia mobile e X na extrema direita. Não introduzir Ajuda duplicada, novos estados de pedido ou alterar fluxos comerciais.

6. Conexão local pelo proxy existente do ERP, inclusive contexto do cliente e uploads no mobile. Rota de mídia local para HTTP site Convex, evitando loopback no celular e credenciais em URL. Documentar configuração de origens/rotas de mídia para a posterior publicação HTTPS. Sem editar env, chaves, usuários, PINs ou arquivos gerados. Novas tabelas aditivas; preservar dados existentes. Antes de sincronizar funções/esquema somente no backend local, guardar cópia local verificável do banco e conferir os arquivos protegidos. Nenhuma publicação externa, mensagem real, operação comercial, commit ou push.

## Evidências verificadas

- src/pages/whatsapp/page.tsx:4872 exporta ManualWhatsAppPanel; controles demonstrativos de áudio/mídia e mensagens nas linhas 2285, 2792 e 3073.
- src/pages/whatsapp/_components/MessageTimeline.tsx e ConversationList.tsx fornecem a base visual de mensagens e contadores.
- convex/schema.ts:1346/1385 exige canal legado whatsapp e apenas pedidoId; convex/ojc/whatsapp.ts possui persistência interna, sem endpoint público do cliente e sem mídia funcional.
- convex/catalog/customerContexts.ts:27, requests.ts:245 e tracking.ts:422 resolvem contexto autenticado e propriedade do pedido.
- src/pages/catalog/page.tsx:2933 e OperationalOrderContact.tsx:68 ainda usam WhatsApp externo.
- OrderSummaryCard, OperationalQueuePicker, StageConversations e fontes DEC-337/334 preservam DNA e recortes.
- src/components/providers/convexUrl.ts e vite.config.ts fornecem proxy local canônico; useCustomerContext.ts usa URL bruta e precisa da resolução canônica para a nova entrada mobile.
- public/alvorada-sw.js não tem push. Referências técnicas verificadas: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia ; https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API ; https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate .

## Validação e limites

Validar cliente/dados de outro cliente, revogação, unidade/posto/courier/permissão do gerente, paginação, reenvio idempotente, chegada concorrente com leitura/status, anexos privados/tamanho/MIME/autor/expiração e identidade separada por contexto. Testar interfaces, rascunhos, prévias, gravação e limpeza, alertas reais, dia/noite e foco. Executar guard:all ao concluir. Mudanças somente nos arquivos do contrato, com baseline anterior preservada. Comparar impressão DEC-336 e proteger sua função.

## Conclusão dos acessos nativos aprovados

Na revisão após `305b628`, o atendimento em Meus pedidos abre o WhatsApp ativo salvo em Gestão → Catálogo Online e APIs, com o protocolo do pedido na mensagem. Em uma unidade sem contato ativo salvo no catálogo público, o atalho usa a conversa nativa. Fonte visual: `codex-clipboard-b49a6f75-c738-4d1f-9b0e-32f494a7f2f5.jpg`.

A revisão local verificou WhatsAppAuthorizedAction.tsx:34–82 (exige telefone ativo e abre destino externo) e StaffActions.tsx:119/197 (copy WhatsApp manual). Estes dois componentes e seus testes integram o item 3 aprovado: o mesmo atalho passa a abrir Conversas nativas mediante autorização retornada pelo chat, sem depender de número WhatsApp e sem conceder permissões. Mantêm ícone, dimensão, navegação e canônicos existentes. A baseline anterior permanece intacta; cópias locais dos quatro arquivos foram salvas antes da alteração.
