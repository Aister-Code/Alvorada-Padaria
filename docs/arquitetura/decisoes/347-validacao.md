# Validacao — DEC-CATALOGO-347

Data local: 13/10/2026. Contrato: conexao-mobile-feedback-salvamento-347.

## Decisoes e escopo

Aplicada DEC-CATALOGO-347, aprovada pelo usuario com "implemente" apos a proposta de seis pontos e a confirmacao de que a tentativa foi no celular. Conservadas DEC-CATALOGO-346, DEC-CATALOGO-345, DEC-CATALOGO-344, DEC-CATALOGO-343, DEC-CATALOGO-341 e DEC-CATALOGO-329. Fonte: DEC-CATALOGO-347-fonte.md e registro pizza.yaml.

1. Os cinco clientes HTTP diretos reutilizam resolveConvexClientUrl, ja usado no login. No preview local, gravacoes, sacola, entrega, envio e taxas usam o proxy da origem da pagina, em vez do loopback do celular. URLs externas e producao conservam o destino configurado. Sessao, payloads, identificadores e transporte nao foram alterados.
2. Falhas conservam a ficha, observacao, escolhas e os dados da retentativa. O PDV mantem a mesma operacao/revisao e oferece seu controle existente de retentativa dentro do dialogo, fora da area desabilitada. Respostas tardias apos desmontagem nao publicam avisos na sessao seguinte.
3. O componente canonico central apresenta erro vermelho e converte erros conhecidos de sessao, permissao, conflito, preco e conexao em orientacoes especificas. Erros desconhecidos continuam genericos; detalhes internos nao sao expostos. Conversoes locais anteriores ao salvamento tambem apresentam erro. Fechar a operacao limpa somente seu token de erro.
4. Verde claro e "Alteracao salva." aparecem apenas apos resposta confirmada. O host compartilhado permanece montado ao fechar a ficha, preserva tema/escala, considera teclado/viewport e permanece acessivel com dialogos Radix. A identidade estavel do aviso evita perder o sucesso em transicoes rapidas erro/salvando/sucesso; entrada, saida e duracao existentes foram preservadas.
5. Autorizacao pendente usa ambar; nao e apresentada como alteracao aplicada. Inclusao no rascunho informa "Item incluido na edicao.", sem anunciar gravacao no banco. Resposta rejeitada ou desconhecida nao fecha a ficha como sucesso.
6. Uma origem de aviso por operacao nos elegiveis compartilhados: edicao/inclusao de pedidos, produtos comuns e pizzas, PDV e Mesas, dia/noite. Mantidos os componentes publicos ProductSheet/PizzaBuilder, precos, CTAs, Ajuda integrada, chat, impressao, permissoes e autorizacoes posteriores. Nenhuma fonte de backend, schema, autenticacao ou configuracao de ambiente foi alterada.

## Verificacoes

- Vitest direcionado: 272 casos aprovados, zero falhas na rodada final. Conexao e cotacoes 47; feedback/edicao de pedidos 78; consumidores PDV/Mesas 60; historico e acoes 87.
- Cinco clientes testados com origem LAN, loopback, desktop, URL externa e modo de producao. Transporte simulado; nenhuma operacao comercial real.
- Banco ficticio: observacao alterada sem mudar quantidade, preco ou total, com autor, horario e conteudo registrados no historico; replay retorna o mesmo resultado sem novo evento.
- Cobertura de erro especifico/vermelho, sucesso confirmado/verde, autorizacao/ambar, rascunho, duplicidade de avisos, conflito, rejeicao, resposta desconhecida, fechamento, retentativa acessivel, dados preservados e troca de sessao.
- Tema, escala, teclado, reduced-motion, portal, live region, foco e dialogo real verificados por DOM. Teste da transicao rapida usa a animacao real.
- Cinco expectativas antigas dos testes foram alinhadas aos titulos/rotulos canonicos ja existentes na linha de base, conservando as verificacoes de protocolo, endereco, envio unico, configuracao, preco e Ajuda. Provider real usado nas regressões que exigem aviso duravel; testes isolados conservam fallback.
- Uma rodada dos consumidores excedeu o limite padrao de cinco segundos em um teste com banco ficticio e deixou operacao assincrona pendente nos seguintes. A rodada final usou limite CLI de quinze segundos, sem alterar assercoes, e aprovou os sessenta casos. Os resultados anteriores foram preservados como diagnostico.
- TypeScript do aplicativo, tipo do teste de backend, build, ESLint e Prettier: resultados registrados nos logs locais. Build conserva o aviso existente de tamanho de bundle.
- Verificacao obrigatoria npm run guard:all: resultado em qa347/guard.log e qa347/run-status.json. O fechamento exige codigo de saida zero.
- Disponibilidade local: HTTP200 para os modulos atualizados e /__convex/version. Isso comprova disponibilidade, sem substituir conferencia visual em aparelho real.

## Limites e evidencias

A falha de URL e verificavel na fonte e compativel com a tentativa no celular. Sem trace daquela tentativa e sem identificacao inequivoca do pedido, nao foi afirmado nem fabricado se o pedido real de R$27,00 havia sido salvo. Nao houve gravacao, ajuste de historico ou atualizacao do banco real.

A conferencia foi por fonte, testes isolados, DOM, tipos e disponibilidade HTTP. Nao houve conferencia visual real no celular ou navegador nesta tarefa. Nao houve staging, commit, push, publicacao HTTPS ou envio de mensagens.

Evidencias em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa347:

- source-before.json e before-source/ preservam a fonte anterior; before-current-task.yaml e before-worktree-baseline.json preservam o contrato anterior.
- connections-tests.json, core-tests.json, consumers-tests.json e backend-tests.json registram as rodadas finais.
- consumers-timeout-before.json e targeted-ui-tests.json preservam diagnosticos anteriores.
- run-status.json, types.log, backend-types.log, build.log, lint.json, format.log e guard.log registram verificacoes.
- preview-health.json registra somente as respostas de disponibilidade HTTP.

A linha de base desta tarefa foi capturada antes das alteracoes de fonte. Guards verificam escopo, arquivos protegidos, staging, decisoes, copy e primitivos canonicos sobre essa linha de base.
