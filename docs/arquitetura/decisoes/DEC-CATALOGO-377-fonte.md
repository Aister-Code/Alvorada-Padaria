# DEC-CATALOGO-377 — Confirmação de retorno compacta

Status: approved_later. O usuário solicitou conferir a mensagem de retorno na etapa Entrega e compactar a caixa, apresentando o screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-a64798fb-1258-482c-a71f-78d455535753.jpg`. Após a avaliação abaixo, aprovou explicitamente nesta conversa em 16/10/2026: “implemente”.

## Proposta aprovada

1. “Liberado” significa conferido e liberado para entrega, não entregue; apresentar “Aguardando saída” nesse contexto.
2. Conferência reabre a conferência, preservando o preparo; Preparo na cozinha reabre o trabalho da cozinha. São correções distintas.
3. Após Sair para entrega, preservar o bloqueio do retorno simples.
4. Título curto “Retornar #000002?”, com X à direita.
5. Destinos em linhas compactas: “Conferência” primeiro e “Preparo na cozinha” depois, mantendo seleção única.
6. Motivo com caixa visível e destaque da DEC376, reduzindo espaços externos.
7. Rodapé Manter / Retornar, com permissões e histórico preservados.

## Fontes e limite da implementação

Verificáveis em `convex/operations/returns.ts`: stage informa Liberado somente quando conference.state é released; allowedTargets oferece setores com trabalho concluído e conferência liberada, e bloqueia saída/entrega registrada, serviço e registros financeiros. availability.canApply permanece condicionado à autorização do servidor. `returnsContracts.ts` define os identificadores reais de destino. `changes.ts`, consulta detail, já expõe fulfillmentOptions.current para distinguir delivery de pickup, sem consulta nova. O modo delivery também identifica o contexto de entrega. Não inferir entrega a partir de Liberado em balcão/mesa/produção ou em contexto desconhecido.

Usar “Aguardando saída” somente para Liberado em contexto de entrega comprovado pelos dados já carregados ou modo delivery; demais estados/canais permanecem factuais. O título curto não repete o destino; garantir que o destino permitido continue visível no corpo mesmo quando houver apenas um. Conferência é rótulo de apresentação do valor separacao, sem renomear payloads, estados, histórico ou confirmação de sucesso. Priorizar sua posição sem seleção automática quando houver mais de um destino, e sem mutar o array de disponibilidade.

Reutilizar OperationalDialog canônico, acrescentando compactação de espaçamento optativa utilizada apenas pela confirmação de retorno; preservar o padrão atual nos demais diálogos. Manter tamanho de letra, área mínima de toque 44 px, rolagem interna, adaptação ao teclado, X, foco, avisos persistentes e bloqueio ocupado. Reutilizar Input e marcador quadrado canônicos, sem variantes locais. Conservar o fundo/contorno do Motivo, dois pulsos breves e movimento reduzido da DEC376.

Preservar todas as autorizações anteriores, motivo obrigatório, fingerprint, retentativa idempotente, bloqueio de duplo toque e registro no histórico. Nenhuma alteração em backend, usuários, permissões ou dados reais; sem deploy, staging, commit ou push. Linha de base e fontes anteriores em qa377/source-before.json e qa377/before na pasta de visualizações desta conversa.

Validar seleção explícita e payload real, ausência de gravação ao abrir/Manter, todos os canais, Grade/Lista dia/noite, mobile/desktop, fonte maior, destino único/múltiplo, movimento reduzido e preservação dos demais diálogos. Executar TypeScript, lint, formatação, build e npm run guard:all.
