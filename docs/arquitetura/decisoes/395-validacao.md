# Retorno integrado a Correções e entregador no cartão expandido

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-395**, **DEC-CATALOGO-386** e **DEC-CATALOGO-394**. Aprovação e evidências: [DEC-CATALOGO-395-fonte.md](DEC-CATALOGO-395-fonte.md).

## Resultado

Os novos retornos públicos, por setor ou item em preparo, criam pendências no fluxo existente de Correções, na mesma transação do retorno. O aviso informa item, setor/posto factual e motivo. O operador autorizado do posto pode concluir o preparo e marcar Corrigido na tela de Produção. Separação/embalo usa sua fila existente. A Central mantém a projeção das mesmas pendências. Não há comunicação externa nem nova concessão de acesso.

Corrigido conserva a confirmação existente e apenas devolve a pendência para nova conferência. A confirmação fica bloqueada enquanto houver correção pendente. Depois de todas as correções prontas, o conferidor autorizado ou a gerência registra Pedido reconferido; o encaminhamento próprio do destino continua sendo uma ação posterior. O retorno já executado pela gerência fornece sua autorização factual, sem pedir outra autorização idêntica. Sessão, unidade, função, posto, cancelamento e bloqueios financeiros, de saída e serviço permanecem verificados pelo backend.

O retorno por setor cria correções somente para itens efetivamente retornados; o retorno à conferência usa os itens atuais para separação/embalo. O retorno por item integra apenas esse item. Uma pendência ativa do mesmo item/destino é reutilizada e a prova Corrigido anterior é invalidada. Eventos e motivos anteriores continuam no Histórico. Repetir a mesma operação devolve o resultado anterior sem criar nova pendência. A chamada interna de applySectorReturn usada para autorizar um problema já registrado permanece sem essa criação adicional, evitando duplicidade nesse fluxo.

Um pedido sem conferência passa a exigir o ciclo quando recebe um novo retorno: usa enqueueConference e a política de responsável padrão existentes. No catálogo, conferenceRequired pertence ao pedido operacional; a solicitação e seu recibo permanecem intactos. Não há migração de retornos antigos nem alteração de pedidos reais para QA. Itens fora da revisão conservam a avaliação gerencial existente, sem acesso novo ao posto.

## Entregador

Quando a seção Entregador está disponível no cartão de despacho, o nome no rodapé aparece apenas na grade recolhida. Expandido ou em lista, o nome fica somente na seção Entregador; o rodapé conserva Conferido e recebido e sua confirmação. Cancelados seguem a mesma regra sem criar ação de recebimento. Contexto e rótulo canônicos do cartão foram reutilizados, sem variante visual local.

Financeiro e encomendas que usam receiptOnly sem uma seção nominal equivalente conservam sua única identificação. O comportamento padrão desses consumidores não mudou. Escolha do entregador em Prontos, recebimento, saída, permissões e handlers de confirmação foram preservados.

## Validação funcional

- **310 testes aprovados, zero falhas no consolidado de 12 arquivos**. consolidated-tests.json combina dez suítes aprovadas de regression-tests.json, os 57 testes de despacho de corrected-tests.json e os 11 de preparation-final-setup.json. Logs preliminares foram preservados.
- Retornos por setor e por item, catálogo/presencial, balcão/mesas/encomendas e destinos existentes, unidade e autorização, idempotência, concorrência, bloqueios de saída/financeiro/serviço, histórico e invalidação de provas receberam cobertura das suítes existentes e dos novos casos.
- O novo teste do ciclo executa retorno público, projeção visível para o posto correto e invisível para outro posto, bloqueio antes da correção, preparo real, recusa a ator sem permissão, Corrigido por ator autorizado, reconferência e liberação explícita. Outro teste repete novo retorno antes da verificação, reutiliza a pendência e preserva o evento anterior. Retorno a separação conserva o preparo dos itens.
- O teste de pedido legado sem conferência cria a conferência obrigatória somente no novo retorno e verifica solicitação/recibo inalterados e replay sem duplicação. O isolamento é do convex-test; nenhum pedido real foi usado.
- Grade/lista e dia/noite verificam uma única identificação nominal, recolhido e expandido, recebimento, cancelados, confirmações e gravações. Financeiro, encomendas e contrato canônico do cartão passaram nas respectivas suítes.
- A primeira execução revelou uma tentativa de gravar conferenceRequired em catalogRequests, campo ausente no schema. A gravação foi removida: somente catalogOperationalOrders muda. Quatro falhas de cancelados eram fixtures sem dispatch na projeção de linha e detalhe; as duas projeções foram completadas, mantendo as asserções.
- A suíte de retorno em preparo teve timeouts de inicialização de módulos em execuções preliminares. A importação dos módulos reais foi movida para beforeAll; cada caso continua com banco e sessão isolados, funções reais e as mesmas verificações. A execução completa final aprovou 11/11. Nenhum timeout foi aumentado, teste desabilitado ou asserção enfraquecida.
- Prettier e ESLint dos oito arquivos TS/TSX alterados: zero erros e zero avisos, lint.json.
- A checagem adicional dos dois testes backend passou. Seu tsconfig temporário externo precisou apontar typeRoots para os tipos Node já instalados no workspace, resolvendo o diagnóstico inicial de process ausente sem mudar dependência ou configuração do projeto.
- npm run build aprovado, incluindo TypeScript e Vite. Permanecem os avisos sobre comentários de anotação da dependência Zod e tamanho do bundle; nenhuma configuração foi alterada para silenciá-los. Evidências: backend-types.log e build.log.

## Validação visual

Prévia isolada com componentes reais, transporte simulado e dados fictícios: Correções → Corrigido → confirmação Correção concluída? → Aguardando nova conferência. Nenhuma liberação automática. O cartão de entregador foi verificado recolhido/expandido nos temas dia/noite, em 360 px e em 320 px com zoom. No cenário noturno, conteúdo e largura disponível mediram 305 px, sem rolagem horizontal; o rodapé continha apenas Conferido e recebido, e o nome aparecia uma vez, na seção Entregador.

É simulação no navegador, não teste físico em Android. Capturas: correcoes-setor-dia.png, nova-conferencia-dia.png, entregador-expandido-dia.png e entregador-expandido-noite-320-zoom.png. visual-proof.json registra o cenário. A aba temporária foi fechada, a viewport restaurada e o servidor isolado 5195 encerrado após verificação do processo.

## Fechamento

Backup SQLite consistente de 95.920.128 bytes, integridade ok, sem sobrescrever backup anterior. Dry run e ativação concluídos com exit 0 exclusivamente em http://127.0.0.1:3210. Não houve codegen, alteração de schema ou índice, nem alteração dos arquivos privados/gerados comparados. O arquivo temporário com credencial foi removido. Após a ativação, a comparação com o backup confirmou os **14 operadores e 51 documentos de negócio inalterados**, com integridade ok. Nenhum pedido real foi modificado para testar o novo fluxo. Evidências em activation395/: backup-proof.json, dry-run-proof.json/.log, activation-proof.json/.log e data-proof.json; backup e provas privadas não são anexados ao relatório.

A auditoria de 2.328 caminhos confirmou alterações somente nos 13 arquivos autorizados, HEAD inalterado e staging vazio. Fechamento por npm run guard:all, com resultado em qa395/guard.log: baseline, contrato, decisões/fontes, escopo, protegidos, staging, copy, catálogo e primitivos canônicos. source-before.json e scope-proof.json permitem verificar a preservação das alterações anteriores.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa395/ e activation395/. Baseline anterior às alterações funcionais: source-before.json, before/, status-before.txt e .codex/worktree-baseline.json. Não houve alteração de schema/índice, codegen, staging, commit ou push. Comunicação externa, push real, HTTPS, domínio, túnel e hospedagem continuam em espera.
