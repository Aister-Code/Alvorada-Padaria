# DEC-CATALOGO-423 — Validação do painel Lista livre

Decisões utilizadas: DEC-CATALOGO-423, DEC-CATALOGO-422 e DEC-CATALOGO-421. Referência e aprovação em [DEC-CATALOGO-423-fonte.md](DEC-CATALOGO-423-fonte.md).

## Resultado

ManagerSectorCard compartilhado apresenta Delivery, Balcão, Mesas, Encomendas e Pendências como seções abertas, com cor no ícone/título, controles contextuais canônicos e divisão discreta entre setores. Etapas deixam de ter caixas internas e segundo atalho redundante. Lista inicia com Delivery aberto; Grade continua disponível. Preferência exclusiva e versionada do painel, independente das filas.

Pendências possui acesso próprio no painel; não exibe total que mistura pedidos e eventos administrativos. Pedidos usa o snapshot autorizado existente no slot canônico. Administrativo conta diretamente entradas sem pedido e abre o mesmo filtro. Cancelamentos, Devoluções e acompanhamento próprio conservam suas rotas e autorizações. Não há faixa rotineira acima do cabeçalho. O sino usa somente autorizações factuais da mesma sessão/unidade, sem nova consulta nem ciência automática. Alerta persistente e feedback de DEC422 permanecem.

## Verificações

Logs e evidências: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa423/`. Baseline original `task-start.json`; contrato e baseline anteriores preservados.

- 198 testes distintos aprovados em 14 suítes: 190 testes das 13 suítes de `tests-final.log` e 8 do painel em `tests-page-final.log`. As duas suítes de apresentação revistas depois também passaram em `tests-recheck.log` (10 testes já incluídos nos 198). Sem erro de executor nessas rodadas. A primeira tentativa teve timeout de worker; verificações que esperavam a apresentação antiga e o mock do painel foram corrigidos e repetidos.
- Conferidos destinos de fila, contadores próprios, zero/carregamento, limite de contagem, preservação de unidade/perfil, filtro administrativo com contador equivalente, autorizações do snapshot e recuperação de leitura. A rotina não dá ciência, não resolve e não navega automaticamente.
- `npm run build`: compilação TypeScript e bundle de produção aprovados; última execução em `build-final.log`. Avisos de tamanho do bundle e anotações da dependência Zod não impedem a compilação.
- ESLint dos arquivos alterados sem erros (`lint.log`/`lint-final.log`). A leitura administrativa mantém um aviso preexistente sobre dependência de efeito; HTML de QA não tem configuração ESLint.
- `npm run guard:all`: baseline, decisões/fontes ativas, copy, escopo, arquivos protegidos, staging, catálogo e primitivos canônicos. Logs `guard.log` e checagem final `guard-final.log`.
- Auditoria contra o início real da tarefa (`scope-proof.json`): somente arquivos autorizados alterados, nenhum protegido ou staging; branch/HEAD preservados. Nenhum commit/push.
- Backend local atualizado em `http://127.0.0.1:3210`, funções prontas às 20:24:02. Sem codegen ou operação em pedidos reais. `.env.local` restaurado e arquivo temporário de autenticação removido.
- Browser: 360 px dia/noite, Lista inicial, Grade, expansão exclusiva, legibilidade dos títulos, acesso Pedidos, motivo resumido e Histórico pelos três pontos. Capturas `painel-dia-noite.png` e `grade-dia-noite.png` no diretório de evidências. A referência HTML aprovada teve SHA256 verificado e corresponde ao registrado na fonte.

QA visual isolada em `/.codex/qa/423-mobile.html`, com dados ilustrativos e componentes do sistema, sem credencial, leitura privada ou mutação. O cliente de contexto atende somente o hook com consulta `skip`. Não constitui teste de pedidos reais ou aceite no aparelho; no celular, recarregar o preview para reiniciar o painel no formato novo. Fluxos de autorização/vibração de DEC422 preservados e cobertos pelos testes existentes; nenhum novo teste físico de hardware nesta tarefa.
