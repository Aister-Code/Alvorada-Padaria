# DEC-CATALOGO-342 — Dados permanentes, edição e impressão após aceite

Data do usuário: 13/10/2026. Decisões usadas: DEC-CATALOGO-342, DEC-CATALOGO-341, DEC-CATALOGO-340, DEC-CATALOGO-338 e DEC-ERP-336. Fonte: DEC-CATALOGO-342-fonte.md e contrato .codex/current-task.yaml.

## Resultado

1. Identificação, horário, ferramentas autorizadas e telefone ficam permanentes nos cards internos. Sem botão/chevron global na primeira linha. Pagamento escolhido, local somente comprovado e troco registrado aparecem completos; não indicam recebimento presumido.
2. Pedido carrega suas configurações, retiradas, adicionais e observações ao expandir; Entrega mostra endereço registrado onde a fonte/setor autoriza; Histórico contém fatos realizados, atual e uma próxima etapa prevista, com autores/horários/alterações. Não há expansão vazia ou endereço consultado de outra fonte como se fosse o destino do pedido.
3. A edição e autorização comuns dispensam Motivo, mantendo auditoria, snapshots e controles de autorização. Cancelamento total autoritativo, recusa, retornos e impedimentos conservam as exigências existentes. Retirados os dois botões Cancelar item; Cancelar pedido e fechamento sem salvar permanecem.
4. Impressão canônica permanece antes do chat desde Aceitos, sem exigir claim nem marcar preparo/conferência. Nas filas em que o encaminhamento ainda era desconhecido, productionForwarded usa fatos já lidos; não representa autorização final. O servidor valida a ficha/revisão/versão no clique. Recebidos, cancelados e público não ganham impressão. Cestinhas de pedido cancelado permanecem na fila de retorno, com impressão oculta.
5. Abrangência: Delivery/Todos, Balcão, Mesas, Produção, Conferência, Entregas, Cestinhas e Caixa. Preservados rascunhos, retenção/paginação, revisão antes do aceite, comandos físicos e financeiros, filtros de unidade/setor/pedidos próprios e regras existentes. As unidades autorizadas fora da Matriz conservam seus controles sem usar a API comercial restrita à Matriz. O Caixa anterior mantém o fechamento em CTA explícito após retirar o cabeçalho clicável.
6. Dados leves reutilizam a leitura existente: sem recibos financeiros ou detalhes por todos os cards. Menu canônico consulta apenas quando aberto ou durante sua operação ativa. Alertas globais permanecem; não há polling de changes.detail para badge de autorização por menu fechado. A produção presencial por item não anuncia seu recorte como a quantidade global do pedido.
7. A ficha de edição em tela cheia, back, título, quantidade e Ajuda da DEC341 permanecem preservados. A captura anexada nesta tarefa é byte a byte a mesma da tarefa anterior; não justificou uma variante nova ou ajuste especulativo. PizzaBuilder, ProductSheet, OperationalCatalogLayer e CatalogPanelHeader continuam protegidos.

## Validação

- 322 casos distintos aprovados dos arquivos afetados; deduplicação dos relatórios e substituição de tentativas com erro em qa342/validation-summary.json. Cobrem dados permanentes, Pedido/Entrega/Histórico independentes, público, diálogos/edição, estados físicos/financeiros, impressão após aceite, autorização, unidade, concorrência, idempotência e preservação da seleção. Casos de interface em dia/noite usam os mesmos componentes/tokens.
- Tipos da aplicação e tipos estritos do backend afetado passaram. Build final passou (aviso existente de tamanho do bundle). Lint final dos 47 arquivos de código permitidos passou com zero erros/avisos.
- npm run guard:all passou antes da ativação e no fechamento após o registro de validação (qa342/guard-final.log). Nenhum staging, commit, push ou publicação externa.
- Falhas iniciais de EPERM/realpath, esbuild/forks e insuficiência de memória ocorreram no ambiente. Reexecuções serializadas, worker único, GOMAXPROCS=2 e limite de heap nos comandos de validação concluíram os casos. Sem mudança das configurações persistentes do computador. Ajustes finais de fixtures/seletores refletem os fatos e os expansores aprovados, sem esconder falha funcional.
- Uma auditoria independente identificou os controles fora da Matriz e a impressora de cestinhas canceladas; ambos foram corrigidos e revalidados.

## Ativação e preservação

Ativação concluída exclusivamente em http://127.0.0.1:3210, sem codegen/env/config/schema ou exclusão de índices. Backend e preview estavam desligados; foram restabelecidos com o executável/configuração existentes e processos ocultos. O backend conserva sua versão e seu banco, escutando em loopback; o Vite usa a configuração existente em 5173. Uma cópia SQLite adicional foi salva antes de iniciar o backend. Nenhum seed, cadastro, pedido, mensagem, aceite, alteração comercial, pagamento ou impressão física foi realizado para verificar.

Exportações antes/depois de banco e armazenamento foram verificadas e são byte a byte idênticas: 122964 bytes, SHA-256 7831b6dc6b14d5f03ea1ebfcca3cdbbc473aa48af4c3e4d6c414c9c89ee8f0de. Env/config/gerados, chat e ficha de impressão, componentes do editor e demais protegidos foram preservados. As 1421 entradas da linha de base original permanecem; os complementos de escopo foram registrados antes de editar os controles canônicos, com hashes originais conferidos. Provas em qa342/actions-scope-proof.json, controls-scope-proof.json, local-activation.json e preservation-proof.json.

Consultas administrativas sem sessão válida foram recusadas; zero operações comerciais reais. A inspeção visual autenticada dos novos cards no preview continua pendente de entrada com perfil autorizado. Testes de tema não substituem conferência visual em todos os aparelhos/fontes. A saída física de 80 mm na Elgin i9 USB/Windows 11 depende do notebook e da impressora conectada. Essas limitações não foram declaradas como testes concluídos.

O backend retomado respondeu com a identidade existente. Preview e módulos canônicos atualizados responderam HTTP 200 em 5173; prova em qa342/preview-probe.json. Dados e armazenamento idênticos e os 2024 arquivos protegidos conferidos; prova em qa342/preservation-proof.json.
