# DEC-CATALOGO-339 — Consulta da Central e recuperação de falhas

Status: approved_later. Data: 12/10/2026.

## Autorização humana

Pergunta nesta conversa: “O chat nativo já foi ativado e validado. A tela interna apresentou um timeout na consulta da Central Administrativa. Você autoriza registrar DEC-CATALOGO-339 e corrigir essa consulta com leituras em lotes, preservando pendências, contagens e permissões, além de reutilizar o aviso de falha/retentativa existente para evitar que uma falha deixe o ERP sem conteúdo?”

Resposta humana: “Autorizar DEC-CATALOGO-339 e a correção descrita”.

## Evidência verificável

- Browser do ERP em localhost:5173, sessão interna existente: a consulta administration/central:summary falhou com “Function execution timed out (maximum duration: 1s)” e a página ficou sem conteúdo. Capturado na conferência da DEC-338, descrito em 338-validacao.md.
- convex/administration/central.ts:576 monta entries completo para contar; linha200 chama currentItems no gerente; convex/catalog/managerIssues.ts:84 usa collectCatalogIssues.
- convex/catalog/managerIssueSource.ts:20–104 faz pelo menos cinco consultas sequenciais por produto, mais consultas por grupo e upgrade. É hipótese forte do gargalo, sem medição isolada prévia; comportamento e equivalência precisam ser testados.
- central.ts:119,312,376,474 percorre recibos repetidamente; linhas407–413 montam conferenceSource antes de descartar destinatário não elegível.
- AdministrativeNotice.tsx:26 e dashboard/page.tsx:206 leem summary sem boundary; AdministrativeArrivalNotice.tsx:69 já contém o aviso “Não foi possível consultar os novos avisos.” e “Tentar novamente”, com superfície canônica.

## Correção aprovada

1. Ler relações independentes do catálogo em lotes, agrupar por produto/grupo/upgrade e reaplicar as regras originais. Preservar pendências, nota/copy, ordem, fingerprints, disponibilidade e filtros. Não truncar silenciosamente resultados nem considerar falha como zero.
2. Indexar os recibos em memória, preservando ordem/prioridade e seleção original. Conferir sent/recipient/unidade antes de montar origem de conferência que será descartada, sem ampliar ou reduzir permissões. Demais estados e ações permanecem.
3. Isolar a leitura de summary nos dois leitores que derrubaram a tela. Reutilizar o aviso de falha/retentativa já existente, extraindo um componente canônico compartilhado quando necessário. Manter o restante do ERP acessível; sem novas variantes de controles, telas ou mensagens comerciais. Falha/loading não substituem dado real por contagem zero. Limpar estado de erro ao trocar sessão/unidade e permitir retentar.
4. Testar equivalência das pendências, autorização, recibos/fingerprints, falha/retentativa e preservação do restante da tela. Tipagem, lint, build, guard:all e conferência real do preview. Antes de sincronizar exclusivamente o backend local, salvar backup verificável de banco/arquivos e proteger env/config/gerados. Não editar usuários, PINs, chat/pedidos, schema ou impressões. Sem publicação externa, staging, commit ou push.

## Fontes visuais preservadas

DEC-CATALOGO-334 para aviso administrativo, superfície de leitura e recuperação; DEC-CATALOGO-338 para o chat já concluído, que fica protegido. A autorização desta tarefa é a resposta humana acima. Os dados sujos anteriores são registrados em baseline antes das alterações desta tarefa.

## Representação canônica do estado desconhecido

DashboardHeader.tsx:29 fornece attentionCount=0; sua descrição acessível anuncia zero mesmo quando o sinal visual é apenas o ponto existente. O item 3 aprovado exige que loading/falha não sejam contagens inventadas. Incluem-se este componente canônico e seu teste para aceitar null como estado desconhecido, reutilizando o ponto já existente; preservar dimensões, ícones, navegação e contagens reais. Complemento de implementação da DEC-339, sem nova proposta visual e sem recapturar hashes da baseline.
