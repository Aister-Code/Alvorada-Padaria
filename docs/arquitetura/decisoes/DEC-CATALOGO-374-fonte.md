# DEC-CATALOGO-374 — Avisos de conferência claros e no momento da execução

Status: approved_later. Fonte: aprovação explícita do usuário nesta conversa em 16/10/2026: “aprovado, implemente os quatro ajustes dos avisos de conferência em todos os elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta imediatamente anterior aprovada:

1. Mensagem direta: “Pedido #000005 para conferir”, com “Responsável: Ruth” abaixo.
2. Avisar quando estiver pronto para conferir, evitando antecipar uma tarefa que ainda não pode ser feita.
3. Botões “Entendi” e “Abrir pedido”. Dentro do pedido, “Conferido” registra a execução.
4. Quando a própria Ruth atribuir a tarefa para si, mostrar apenas uma confirmação breve e registrar no histórico, sem aviso adicional pedindo ciência.

Evidência da dúvida: screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-e21fbfb2-33f0-4f64-96f3-04ed78e0bb27.jpg`, com “Conferência atribuída”, “Conferência designada a Ruth” e “Encaminhado por Ruth” no mesmo aviso. Código de origem preservado em `qa374/before` na pasta de visualizações desta conversa.

## Escopo autorizado e preservação

Aplicar na notificação global compartilhada, detalhe da pendência e lista da Central Administrativa, preservando os componentes canônicos, cores por setor e temas existentes. Usar número factual do pedido e nome do responsável; não repetir remetente quando ele for o próprio responsável. Sem responsável, manter orientação de definir conferente. Impedimentos continuam identificados como impedimentos, sem serem mascarados como mera atribuição.

Derivar prontidão dos itens atuais pela origem autorizada já consultada: ao menos um item e todos preparados. Manter a tarefa e os contadores da Central; filtrar somente o aviso de chegada normal até a prontidão. Impedimentos reais continuam avisados, inclusive antes do preparo e para quem se designou. Alterar a identidade da projeção quando o pedido fica pronto para que ciência de uma atribuição prematura anterior não silencie a chegada no momento devido. Nenhuma mudança no status do pedido, conferência, produção ou no pagamento.

Autodesignação é verificada pelas identidades factuais do responsável e de quem registrou a designação, comparadas com a sessão atual. Não inferir por igualdade de nomes, remetente do pedido ou papel. Suprimir somente a chegada redundante para essa mesma pessoa; manter pendência, acesso, demais destinatários autorizados e registros históricos existentes. Reutilizar a confirmação verde breve já exibida pelo controle ConferenceResponsibility após o retorno da gravação. Não criar ciência automática nem reescrever histórico.

“Entendi” mantém a ciência independente do aviso, sem marcar pedido conferido. “Abrir pedido” navega ao pedido exato na conferência existente, reutilizando o contexto da Central; não assume, libera ou conclui e não navega para uma fila genérica quando falta o alvo. Transportar apenas referência de pedido já autorizada pelo snapshot. Preservar bloqueios de operação em andamento, contexto de sessão/unidade, autorização definitiva no backend, Grade/Lista, botão Conferido, recebimento do entregador, chat, impressão e cancelamento. Demais tipos de avisos mantêm textos e comportamentos.

Decisões vigentes: DEC-CATALOGO-373, 372, 371, 370, 368 e demais do contrato. Somente DEC374 refina o aviso de atribuição de conferência; não remove as autorizações anteriores. Contrato e linha de base registrados antes de edições funcionais. Sem alterações de usuários, PINs, permissões, schema, índices ou dados reais de pedidos.

Validar em testes isolados: prontidão, retorno ao preparo, autodesignação, outra pessoa com mesmo nome, outros destinatários/unidades, ciência sem conclusão, abertura exata, impedimentos, falha/retentativa e confirmação somente após salvar; temas dia/noite e layout mobile/desktop. Executar TypeScript, lint, formatação, build e `npm run guard:all`. Ativação somente no backend local já usado pelo preview, com cópias completas antes/depois na pasta `qa334` autorizada anteriormente; sem codegen, mudanças de schema/índices, backend remoto, publicação HTTPS, staging, commit ou push.

Validação do título aprovado em 320 px identificou que o cabeçalho de OperationalDialog não reservava largura para o X canônico. Complemento técnico de escopo, antes da edição e sem recapturar alterações: permitir o título encolher/quebrar e reservar a largura do alvo de fechar. Mantidos o mesmo componente, ícone, tipografia e comportamento; nenhuma variante local. Prova: `qa374/dialog-scope-proof.json`.
