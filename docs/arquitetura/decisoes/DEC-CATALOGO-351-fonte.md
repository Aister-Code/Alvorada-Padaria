# DEC-CATALOGO-351 — Responsavel e retorno dos cancelamentos

Status: approved_later. Aprovacao verificavel no dialogo atual em 14/10/2026.

O usuario aprovou: "aprovado, implemente os oito pontos dos cancelamentos no modo dia e noite, com responsável configurável e aviso ao solicitante. comunique cada etapa concluída e mantenha as autorizações que jah temos."

Proposta imediatamente anterior aprovada: (1) configurar perfil gerente/proprietario, pessoa e substituto elegiveis; (2) mostrar responsavel na janela, selecionavel entre autorizados; (3) identificacao factual do encaminhamento, pedido nao muda ate decisao; (4) alerta persistente para analise com visibilidade gerencial geral preservada; (5) Cancelamentos/Minhas solicitacoes Aguardando/Aprovadas/Recusadas; (6) aviso ao solicitante ate abrir resposta, leitura nao decide; (7) solicitante igual autorizador confirma na propria janela, resultado verde e sem pendencia/comunicacao a si; (8) historico de solicitante/autorizador/motivo/horas e regras financeiras/concorrencia/dia/noite preservadas.

Steering autorizado: "faça um destaque no campo motivo, pois assim guia o preenchimento passo a passo apos confirmar o gerente/pessoa autorizada para cancelar." Usar responsavel antes do motivo, campo realcado com hierarquia suave dos controles/superficies existentes, sem janela intermediaria ou campo obrigatorio generico.

Esta aprovacao complementa DEC350. Substitui SOMENTE a obrigacao antiga de todo cancelAll ser pendente mesmo para o proprio responsavel autorizado; mantem ciencia incapaz de decidir e as permissoes de todos os gerentes/proprietarios. Autoriza campos opcionais de encaminhamento em orderChanges, pequena tabela de configuracao por Matriz e indice de solicitante para acompanhamento privado; necessarios para persistencia dos pontos aprovados. Nao alterar usuarios/PINs/papeis/unidades, auth, gerados, schema alheio ou mutacoes financeiras de outros modulos. Sem novos privilegios nem restricao do poder existente de outros gerentes/proprietarios decidirem. Configuracao ainda vazia resolve perfil gerente com alternativa proprietarios ativos elegiveis; nao inferir turno ou presenca online. Dados legados continuam validos, historicos sem responsavel informado nao inventam pessoa.

## Evidencia e implantacao

- changes.ts:authorize e decide validam sessao/papel/unidade/versao/fingerprint/nonce. submitChange:611-612 exclui cancelAll da aprovacao direta. Quando save traz responsavel confirmado, comparar ID real do ator autorizado e aplicar na MESMA transacao os mesmos apply/preview/contabilidade de decide, com requested e approved nos eventos. request legado explicito continua protocolado. Nenhuma etapa pendente e publicada numa transacao direta concluida.
- changesContracts:changeFields ja guarda requested,decided,reason,before; adicionar routing opcional com snapshots responsavel/substituto. Esquema novo apenas cancellationSettings por unidade e by_requester em orderChanges; existentes por estado/order permanecem.
- cancellations.ts leituras gerais sao gerenciais. Reusar DTO historico e acrescentar leituras privadas por requested.actor.operatorId, excluindo terceiros; resposta notificavel apenas quando decidido por outra pessoa. Leitura idempotente usa recibo existente administrativeReceipts por ID/fingerprint, nunca muda pedido/decision.
- central.ts:502 gerentes recebem todos cancelamentos, solicitante atendente ainda excluido. Projetar o MESMO cancellation:<id> em Enviados/historico privado e resultado do solicitante, sem segundo registro de negocio. Apenas resultado lido pode sair do aviso/contagem de resposta; pending permanece ate decide.
- Global OrderCancellationNotice/OperationalViewport da DEC350 fornecem um unico publisher/slot/modal, recuperacao e altura preservados. Compor ali a apresentacao das respostas privadas, sem perder pendente conhecido, nenhuma segunda consulta por portal e sem afetar login/publico. Alertas somente ERP aberto, push permanece para etapa HTTPS.
- OrderChanges janela usa OperationalDialog/Input/Select canonicos. Configuracao acessivel na fila geral Cancelamentos; Minhas solicitacoes tambem pela principal e Central. Campos de encaminhamento validam elegibilidade no servidor e nunca concedem autorizacao pela escolha do nome. Responsavel indisponivel exige revisao, sem redirecionamento silencioso da escolha confirmada.

## Validacao

Banco ficticio: configuracao/permissoes/substituto/versao/conflito, pedido encaminhado/snapshots/legados, privacidade de Minhas solicitacoes, resultado aprovado/recusado/reload/leitura distinta de decisao, auto-confirmacao atomica/autoria/nonce/replay/financeiro, dia/noite/rascunhos/erro e realce motivo. Tipos app/backend, build, lint, Prettier, guard:all e auditoria da baseline. Ativacao exclusivamente local depois de backup completo antes/depois na qa334 ja autorizada e dry-run sem excluir indices. Sem mutacao de pedido ou configuracao real em QA, cloud, publicacao HTTPS, staging, commit ou push.

## Complemento de regressao necessario

OrderActionsMenu.test.tsx exercita a janela real de cancelamento e ainda busca label Motivo e desconhece a consulta nova de responsavel. Liberado somente esse teste antes de edita-lo para fornecer destinatario diferente do solicitante e conferir Motivo do cancelamento, mantendo a verificacao de solicitacao sem cancelamento direto. O runtime OrderActionsMenu.tsx continua protegido. Baseline inicial e deltas/fase anterior preservados em qa351; captura por ferramenta normal. Nenhuma funcao nova nem negocio modificado por este complemento.
