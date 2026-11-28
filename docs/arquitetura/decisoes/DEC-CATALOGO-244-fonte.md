# DEC-CATALOGO-244 — Etapa 5.6: envio, confirmação e recuperação

Status: approved_later. Fonte: conversa local de 2026-10-05.

## Aprovação verificável

A proposta imediatamente anterior enumerou confirmação “Pedido enviado”, resumo, protocolo curto como #000001 e repetição após falha sem perder dados ou duplicar. A pergunta detalhou andamento “Enviando pedido…”, falha “Não foi possível enviar. Tente novamente.”, CTA “Voltar ao cardápio”, sacola disponível para nova compra somente depois da confirmação e resumo enviado disponível. Protocolo sequencial curto foi recomendado, separado da sequência de clientes.

O usuário aprovou com este ajuste literal:

> Creio que Aguardando atendimento pode deixar o cliente ansioso, apenas enviar nova comunicacao a partir do inicio do preparo, que seria a aceitacao pela cozinha e seguir de acordo com as demais etapas.
> para o cliente receber a comunicacao pelo celular que cadastrou, sem ser pelo cardapio, o Alvorada precisa instalar algum responder ou pelo sistema é possivel fazer isso? aprovado para proxima etapa

## Recorte implementável

Conectar Enviar pedido à transação privada já aprovada, exclusivamente Matriz. Habilitar somente com cadastro próprio e cotações de sacola/entrega confirmadas, total e pagamento válidos. Durante envio bloquear cliques concorrentes e edição dos dados da tentativa. Sucesso/protocolo somente após recibo do servidor. Confirmação exibe “Pedido enviado”, protocolo e resumo imutável, sem texto de espera, sem informar pagamento recebido ou preparo inexistente.

Protocolo numérico sequencial com no mínimo seis dígitos, como #000001, atribuído atomicamente à nova solicitação, separado do código de cliente. Repetição conserva o número; falha não consome número. Registro anterior eventualmente sem número mantém seu protocolo técnico, sem reescrever histórico. Contador privado da Matriz sem reset diário ou limite comercial inventado. Sequência cresce sem truncar dígitos.

Tentativa persistida neste navegador antes do envio; guardar apenas IDs de cotações, versão, total, preferência e chave aleatória, vinculados à credencial privada existente. Recuperação e repetição usam a mesma tentativa e contexto, incluindo resposta perdida/recarregamento. Nenhuma credencial em URL/log ou snapshot, nenhuma fila de envio automático offline. Falha preserva sacola e preenchimento. Condições rejeitadas pelo servidor voltam à revisão com mensagens canônicas já aprovadas; resposta ambígua exige recuperar a tentativa antes de liberar outra confirmação. Recibo enviado permanece imutável. Sacola só libera os itens da revisão efetivamente confirmada, conservando eventual montagem posterior. Resumo enviado permanece acessível pelo controle canônico Meus pedidos (última solicitação neste contexto/navegador); não apresentar isso como histórico operacional completo.

Reutilizar painel, cabeçalho, dock, tipografia, cards, resumo e Editar canônicos. Resumo confirmado não oferece edição do snapshot enviado; alteração/cancelamento continuam no checkpoint operacional próprio. Preservar teclado, rolagem, fotos, composição por metade, preços, configurações, cadastros, sessões, observações do gerente e Filial.

## Comunicação futura e limites

O estado interno aguardando_atendente continua necessário à fila e não é mostrado ao cliente. Atendimento continua conferindo/aceitando antes de liberar preparo; esse aceite não equivale a preparo iniciado. Primeiro aviso posterior ao envio será disparado pelo início real/aceite da cozinha, seguido das etapas pertinentes de entrega/retirada. Motivos de recusa/exceções serão homologados na etapa 6, sem silenciar problema real nem inventar prazo.

A pergunta sobre aviso no celular autoriza avaliação, não contratação/ativação de canal externo. Fonte local: convex/ojc/whatsapp.ts, enviarMensagemWhatsApp apenas grava mensagens/conversa, sem transporte externo; App.tsx e src/pages/whatsapp/page.tsx possuem área de atendimento. Fonte primária consultada: https://whatsappbusiness.com/products/business-platform/ (API para atualizações de pedidos) e https://whatsappbusiness.com/policy/ (permissão de contato e templates para mensagens iniciadas pela empresa). ERP pode integrar diretamente a plataforma oficial ou provedor; aplicativo responder não é obrigatório. Número empresarial, conta/acesso, modelos, permissão do cliente, tratamento de entrega/falha e configuração dependem de checkpoint próprio. Não prometer aviso automático ou registrar mensagem como enviada sem transporte confirmado; não ativar WhatsApp/SMS/push nesta etapa.

## Validação e preservação

Contrato .codex/current-task.yaml e baseline .codex/worktree-baseline.json; evidência prévia congelada em %TEMP%/alvorada-submit244-before.json. Testar transação/contador/repetição e UI em banco isolado, falha/recarregamento/credencial concorrente, mudanças de condições, troco e snapshot. Executar TypeScript/build, lint, guard:all; conferir arquivos protegidos, tabelas/índices anteriores e registros antes/depois. Ativação apenas no backend local dos previews após validação. Sem solicitação comercial real, mensagem externa, login de operador real, staging, commit ou push.
