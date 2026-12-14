# DEC-CATALOGO-338 — Validação do chat ERP

Data: 12/10/2026. Implementação nativa ativada somente no backend local. Nenhuma publicação HTTPS, configuração de API WhatsApp ou assinatura push foi realizada.

## Decisões e escopo

DEC-CATALOGO-338 define o canal ERP, esclarecimentos humanos, Ajuda/Meus pedidos, áudio/mídia e avisos abertos. DEC-CATALOGO-337 mantém os cinco ajustes de resumo, conversa e expansão. As bases DEC-CATALOGO-335/334/333/331 preservam identidade, alerta administrativo, timeline, permissões e recortes de fila. O contrato `.codex/current-task.yaml` lista todos os arquivos autorizados e suas fontes.

O complemento final incluiu os dois atalhos existentes WhatsAppAuthorizedAction/StaffActions e seus testes. As 1366 entradas/hashes originais da baseline permaneceram idênticas; somente o hash do contrato e sua lista de proteção foram sincronizados. O guard detectou inicialmente esse hash desatualizado; após a sincronização, passou integralmente. Não houve recaptura das mudanças funcionais como baseline.

## Comportamento entregue

- Cliente inicia conversa pela Ajuda ou por Meus pedidos, usando contexto autenticado. Colaborador abre Conversas ou o balão da etapa/pedido. O canal nativo não exige número WhatsApp ativo e não concede novas permissões.
- Texto persistido, autoria/horário, paginação, leitura parcial e reenvio idempotente. Ler não conclui atendimento; mensagem nova reabre pendência. Contexto não mescla clientes que informem o mesmo telefone.
- Áudio real, prévia/cancelamento/envio; imagem, áudio, vídeo e PDF privados. A reserva é verificada por autor/alvo, expira e valida assinatura, MIME e tamanho real. Credenciais não aparecem em URL.
- Alertas com ERP aberto: aviso de chegada, contador/ponto persistente e som/vibração mediante suporte/ativação. O aviso pode ser minimizado sem dar atendimento como concluído. Cliente vê Alvorada; colaborador vê o cliente.
- Mídia e contexto do cliente usam o proxy local canônico, evitando loopback no celular. O contrato de canal futuro permanece separado do transporte ativo ERP.

## Verificações executadas

282 testes distintos em 30 arquivos passaram, em lotes focados, sem enviar mensagens ou cadastrar pedidos reais:

| Grupo | Testes distintos | Evidência |
|---|---:|---|
| Backend nativo, mídia/HTTP, diretório e helpers | 60 | 58 iniciais; 15 afetados após contadores e 24 após seção factual, com dois casos novos |
| Painel, mídia, gravador, inbox/API e atalhos | 50 | 25 do chat e 25 das entradas; lint limpo |
| Provider, entrada pública, alertas e integração de contatos | 38 | Testes de acesso/limpeza/avisos e preservação do cadastro |
| Integrações da aplicação, Ajuda, Meus pedidos, permissões e resumo | 80 | 13 helpers/dados, 21 navegação, 28 cadastro público, 12 contato público e 6 resumo |
| Regressão de segurança do canal legado | 54 | `legacy-security-regression.log` |

Tipagem estrita do backend e testes passou. `tsc --noEmit -p tsconfig.app.json` e `tsc --noEmit -p tsconfig.node.json` passaram. ESLint dos arquivos alterados passou. Vite build passou (2915 módulos); advertências de anotação de dependência e tamanho do bundle foram preservadas, sem alterar bibliotecas ou arquitetura fora do escopo.

`npm.cmd run guard:all` passou antes da ativação. O launcher local já existente encaminha npm ao runtime pnpm empacotado; nenhuma instalação foi feita. Guardas comprovam fontes/decisões ativas, copy, componentes canônicos, escopo, arquivos protegidos e staging vazio. A repetição de fechamento está registrada em `guard-final.log`.

## Ativação e preservação

Artefatos locais: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa338/implementation`.

Antes: `local-before-with-storage.zip`, 114316 bytes, SHA-256 `b4c656462b0e1fa15672026fe982eff002addf9cb253d1a8b9f4197c2bfe7c23`.

Depois: `local-after-with-storage.zip`, 116556 bytes, SHA-256 `a8fd1c243d40628090ce6f565478d5dbceb5a132a700e4dd6bf25c926054289f`.

Ambos são ZIPs verificados com banco e armazenamento. A ativação foi explicitamente direcionada a 127.0.0.1:3210, sem codegen e com tipagem independente concluída. O CLI removeu automaticamente o seletor local de `.env.local`; a checagem detectou a alteração. A linha conhecida foi restaurada **somente depois de conferir correspondência exata com o SHA-256 anterior**. Env, configuração local e arquivos gerados terminaram byte a byte idênticos; `local-activation.json` registra a ocorrência e a restauração.

A comparação das exportações confirmou que todas as tabelas de dados já existentes ficaram idênticas. Só mudou o registro interno `_tables` para acrescentar as cinco tabelas vazias do chat nativo.

Probe sem autorização: `chat/native:context` registrado retorna `available=false`; mídia privada retorna HTTP 403. Nenhuma mensagem, upload de usuário, pedido, impressão física, alteração de PIN/permissão, staging, commit ou push foi realizado.

OrderConferenceBoard.tsx permaneceu integralmente igual ao início da DEC-338, comprovando preservação da impressão DEC-336; SHA-256 `f18521c2a8b9a9e1216d078a35b6013f3442cc5155fcd72f5568e39c494f74eb`. Evidências `source-preservation-proof.json`, backups e `snapshot-table-preservation.json`.

## Conferência visual e limites

CUA no browser real, largura 390×844: Ajuda/Falar com atendente confirmado em dia e noite; identificação prévia mostrou os campos existentes sem envio. Fechamento, retorno ao modo dia, restauração da largura e remoção da aba de QA realizados. Imagens `ajuda-chat-mobile.jpg` e `ajuda-chat-mobile-noite.jpg`.

A sessão pública usada possuía contato local, sem contexto autenticado/pedido disponível. Não criei identidade ou pedido real para forçar a conferência. Meus pedidos e chat completo foram verificados pelos testes de integração, não por envio real nesse browser.

O preview interno encontrou timeout da consulta existente `administration/central:summary` (máximo 1 segundo), deixando a página sem conteúdo após recarga. Isso limitou a conferência visual da inbox interna. A consulta e seu aviso global são arquivos protegidos fora da DEC-338; não foram modificados. O backend nativo passou seus probes e testes.

A auditoria somente leitura identificou que `central.ts:576` monta todas as entradas; o caminho do gerente chama `currentItems` (`central.ts:200`, `managerIssues.ts:84`) e `catalog/managerIssueSource.ts:20–104` executa pelo menos cinco consultas sequenciais por produto, além de personalizações/upgrades. É uma hipótese forte para o timeout, não uma medição isolada. Recibos são pesquisados repetidamente em arrays; conferências têm sua origem montada antes de filtrar o destinatário. Os leitores AdministrativeNotice e dashboard/page não possuem a proteção já existente em AdministrativeArrivalNotice.

Proposta DEC-CATALOGO-339, **pendente de aprovação, não implementada**: leitura em lotes e agrupamento das relações do catálogo, preservando regras/fingerprints/ordem; recibos em Map e descarte autorizado antes de montar a conferência; proteção dos dois leitores de resumo, reutilizando o fallback/tentar novamente canônico do aviso já existente e sem apresentar zero como resultado válido. Arquivos principais seriam managerIssueSource, central, AdministrativeNotice, dashboard/page, o leitor canônico de aviso e seus testes, além do contrato/registro próprios. Não alterar dados, contagens, permissões, configurações ou o DNA visual. Verificar equivalência das pendências e acesso, falha/retentativa e carregamento real da tela.

Push com app fechado/bloqueado permanece posterior ao HTTPS, conforme resposta humana. Gravar microfone em IP HTTP pode ser bloqueado pelo browser; seleção de áudio é alternativa. Som/vibração não têm suporte universal. Pedidos presenciais antigos sem vínculo público comprovado não recebem acesso nativo presumido por nome/celular; dependem de ligação segura aprovada.
