# DEC-CATALOGO-351 — validacao dos cancelamentos com responsavel

Data: 2026-10-14T20:57:11.166Z. Aprovacao e steering em DEC-CATALOGO-351-fonte.md, registro pizza.yaml e contrato .codex/current-task.yaml. Mantidas DEC350,349,348,347,346,345,344,343,341,329 e334; somente o cancelamento confirmado pelo proprio responsavel autorizado substitui a pendencia obrigatoria antiga da DEC350. Sem staging, commit ou push.

## Oito pontos implementados

1. Cancelamentos / Configuracao: perfil padrao gerente ou proprietario(a), pessoa e substituto ativos/autorizados da Matriz. Versao, conflito e repeticao idempotente protegem a configuracao. Configurar destinatario nao cria privilegio nem restringe poderes gerenciais anteriores. Sem configuracao gravada, resolve gerente ativo elegivel e alternativa de proprietarios; nao presume turno ou presenca online.
2. Na janela, responsavel vem antes do Motivo do cancelamento realcado nas superficies canonicas dia/noite; trocar responsavel direciona foco ao motivo. Destinatario inicialmente apresentado fica preservado durante o rascunho se outro usuario muda o padrao. Pessoa indisponivel exige revisao, sem redirecionar a escolha confirmada.
3. Encaminhamento guarda snapshot factual do responsavel/substituto em cancellationRouting opcional no pedido de alteracao. Solicitacao para outra pessoa conserva o pedido ate decisao. Legados nao recebem pessoa inventada ou migracao de dados.
4. Alerta geral da DEC350 continua ate decisao, com visibilidade/poderes de todos os gerentes e proprietarios autorizados. Responsavel indica encaminhamento, sem impedir intervencao legitimamente autorizada.
5. Principal / Minhas solicitacoes e Cancelamentos / Minhas solicitacoes: Aguardando, Aprovadas, Recusadas. Queries por requested.actor.operatorId e unidade; nem atendente nem outro funcionario le registros de terceiros. Detalhe proprio nao renderiza botoes de decisao/configuracao.
6. Aviso persistente de resposta aprovada/recusada enquanto ERP aberto, inclusive primeiro carregamento, ate leitura registrada ao abrir detalhe especifico. Leitura idempotente no recibo existente nao altera state/version/historico comercial. Fonte cancellation:<id> permanece unica na Central, Enviados e historico; resultado do solicitante nao cria mensagem/tarefa de negocio duplicada. Erro/loading conserva pendencia ou resposta conhecida; snapshot confirmado limpa erro de rede perdida. Composicao usa um unico publisher e os slots canonicos da DEC350.
7. save com responsavel explicito igual ao ator gerencial autorizado aplica o MESMO preview/apply/contabilidade da decisao na mesma transacao; requested e approved registrados com autor e motivo, resultado final aprovado e feedback verde, sem publicar pendencia intermediaria nem notificar a propria pessoa. request legado explicito segue protocolado. Nonce/replay/fingerprint e autorizacao atuais preservados.
8. Historicos solicitante/responsavel/autorizador/motivo/horas permanecem factuais. Regras financeiras e apply/decide existentes preservados. Temas, escolhas canonicas, foco, validacao, erros e drafts verificados, incluindo congelamento do destinatario e resultado privado.

## Verificacoes

- backend: 105/105, zero falhas.
- queue: 82/82, zero falhas.
- central: 72/72, zero falhas.
- notice: 101/101, zero falhas.
- history: 66/66, zero falhas.
- portals: 36/36, zero falhas.
- queueRecovery: 16/16, zero falhas.
- queueEditor: 47/47, zero falhas.
- Total distinto, substituindo relatorios anteriores dos mesmos arquivos pelas regressoes finais: 464 testes, 22 arquivos. Banco ficticio nos testes comerciais, sem alteracao de pedido ou configuracao reais em QA.
- tsc -b, tipos backend separados, vite build, ESLint, Prettier e npm run guard:all: exit0. Guard repetido apos ativacao e documentacao.
- Auditoria confronta baseline inicial (1475 entradas), fase adicional antes de editar somente OrderActionsMenu.test.tsx e copias source-before; zero delta protegido/externo, staging ou copia original invalida. Runtime OrderActionsMenu, auth/PINs, gerados e regras de papeis protegidos.
- Esquema aditivo: tabela cancellationSettings e indice by_requester; campo cancellationRouting opcional. Demais tabelas/indices preservados, sem backfill de pedidos.

## Ativacao local e dados

- Alvo http://127.0.0.1:3210, backups completos banco/armazenamento qa334/351-before-data.zip e351-after-data.zip, dentro da autorizacao local DEC334. Logs qa351 com segredos filtrados; env temporario removido.
- Dry-run exit0 e No indexes are deleted by this push; deploy local --codegen disable --typecheck disable depois de validacao externa. Sem cloud/HTTPS/publicacao.
- 809 documentos antes e 809 depois; documentos existentes inalterados. Tabela nova vazia registrada separadamente na comparacao; nenhuma configuracao de pessoa real foi escolhida pelo agente.
- Hashes .env.local, configuracao local, convex.json, schema apos edicao aprovada e arquivos gerados preservados na ativacao.
- Endpoints novos instalados: options, mineSnapshot, mineList rejeitam credencial ficticia; mineDetail/detail rejeitam ID ficticio malformado (autorizacao e privacidade de detalhe verificadas no fakeDB). Zero application mutations na prova local. HTTP preview e modulos 200.
- Navegacao visual em aparelho fisico nao realizada; verificacao DOM/temas/foco automatizada. Nao contornou politica de URL do navegador. Recarregar preview remove eventuais boundaries que tenham visto endpoints novos antes da ativacao.

Evidencias em C:\Users\aiste\.codex\visualizations\2026\10\03\01a10295-f249-7651-98a5-df29658498b8\qa351: source-before, baseline inicial/fase, oito relatorios de testes, run-status, logs checks, final-audit, dry-run-proof, activation-proof, export-comparison e endpoint-proof.
