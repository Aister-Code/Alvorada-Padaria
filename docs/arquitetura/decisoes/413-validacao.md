# DEC-CATALOGO-413 — Validação de escolha em Prontos

Data: 20/10/2026. Decisões usadas: DEC-CATALOGO-413, DEC-CATALOGO-389 e DEC-CATALOGO-412.

## Resultado

DispatchControl remove a primeira designação na Entrega, tanto no resumo como no corpo completo. Sem responsável, reaproveita Aguardando entregador e não consulta a escala nem oferece recebimento/saída. Com responsável existente, preserva nome e Conferido e recebido quando elegíveis; a troca continua por CourierAssignment e fica restrita ao perfil autorizado, pedido disponível/não cancelado e estado assigned. O servidor e suas permissões permanecem intactos.

DispatchRows usa o detalhe atual de DispatchControl nos pedidos liberados, sem depender de row.dispatch para escolher o CTA. O nome atual é compartilhado com o cabeçalho da seção Entregador pelo callback existente, preservando a identificação em grade/lista quando a lista estiver desatualizada, sem duplicar o nome no expandido. Sem novos controles ou estilos.

Prontos conserva ConferenceConfirmation e CourierAssignment: Pedido conferido → confirmação → escolher entregador válido → Encaminhar à entrega, com expectedCourierVersion. A seleção inicial e as condições já existiam em DEC389 e foram preservadas. A proposta de separar conferido de recebido e encaminhar recusas permanece documentada, sem implementação ou novo fato operacional nesta tarefa.

## Verificações concluídas

- **193 testes aprovados, zero falhas**, em cinco arquivos: dispatch (incluindo 22 novos casos), OrderConferenceActions, CourierAssignment, finance e ServiceJourneyQueue. Cobrem os dois temas, grade/lista, ausência de primeira escolha, recebimento único, nome atual com lista desatualizada, troca por gerente/atendente com revisão e pedido corretos, bloqueios após saída/entrega/cancelamento e escolha/conferência/encaminhamento em Prontos.
- ESLint de DispatchPanel.tsx e dispatch.test.tsx: aprovado.
- `npm run build`: aprovado, incluindo TypeScript. Avisos de anotação de dependência e tamanho do bundle não impediram a compilação.
- Prettier dos dois arquivos TypeScript e documentos da decisão: aprovado.
- `npm run guard:all`: aprovado (baseline, decisões, copy, escopo, protegidos, staging, fonte do catálogo e primitivos).
- Prova de escopo: nenhuma alteração fora dos arquivos permitidos, nenhum arquivo em staging e branch/HEAD preservados em relação ao início da tarefa. A árvore já continha 1.780 entradas de alteração; a baseline e as cópias externas preservam essa distinção.
- Leitura do preview HTTPS existente no navegador: página de login carregou normalmente. A aba temporária foi encerrada; não houve login, alteração de pedidos ou teste físico no celular.

A revisão automática bloqueou a criação/execução de uma prévia isolada com transporte simulado; retornou apenas blocked by policy, sem motivo detalhado. O comando não iniciou o processo. A validação de comportamento dia/noite ficou nos testes automatizados, sem afirmar revisão visual dessa nova mudança em sessão operacional.

## Escopo e evidências

Baseline capturado antes do produto em `.codex/worktree-baseline.json`. Evidências externas em `%LOCALAPPDATA%/AlvoradaERP/qa413`: `before.json`, cópias dos arquivos anteriores em `before/`, `tests.json`, `tests.log`, `build.log`, `guard.log` e `scope-proof.json`.

Somente o componente canônico DispatchPanel.tsx, seu teste e os documentos/contrato permitidos foram alterados. Sem alteração de backend, schema, dados reais, configuração, permissões, estágio, confirmação de recebimento ou retorno. Sem staging, commit ou push.
