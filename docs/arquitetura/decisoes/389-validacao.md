# Suítes corrigidas e entregador em Prontos

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-389**, **DEC-CATALOGO-387** e **DEC-CATALOGO-386**. Fonte humana e alcance em [DEC-CATALOGO-389-fonte.md](DEC-CATALOGO-389-fonte.md).

## Resultado

- As duas suítes originais foram corrigidas: **38/38 casos aprovados**, eliminando as 19 falhas diagnosticadas. GroupedOperationalOrders agora usa OperatorContext no wrapper (inclusive rerender), preserva a asserção de zero leituras privadas nos vinte cartões retraídos e espera as quatro consultas atuais ao abrir um pedido. CatalogReception registra os módulos e usa respostas reais de pagamento e retorno de preparo. Sem debug temporário nem alteração de regras para acomodar mocks.
- Fluxo comum em Prontos: **Pedido conferido → confirmação Sim/Não existente → Designar entregador → Encaminhar à entrega**. O nome selecionado e seu ícone de edição ficam visíveis antes do encaminhamento. A leitura atualizada do servidor libera o CTA; o sucesso local da designação sozinho não o libera.
- Abrange delivery de catálogo, presencial e encomendas com entrega, pelo mesmo componente e a mesma origem de conferência. Retirada e mesas conservam suas ações sem entregador. Escala configurada e disponibilidade continuam validadas pelo controle CourierAssignment existente, inclusive o único entregador do período.
- Gerente/Atendente continuam autorizados a designar; a conferência e o encaminhamento continuam exigindo sua função e designação atuais. Separação sem direito de escolher vê Aguardando entregador. Atendente sem direito de conferir pode escolher após a conferência autorizada, sem ganhar o CTA de encaminhamento. Sessão, unidade, confirmação de recebimento, saída e retorno gerencial de etapas permanecem protegidos.
- A escolha em Prontos cria o fato versionado/auditado de designação, mas não libera o pedido. Ele continua em Prontos; fila e contador de Entrega não o antecipam, e recebimento, saída e fundo inicial ficam bloqueados. As regras históricas de custódia/complemento financeiro sem conferência obrigatória foram preservadas.
- Encaminhamento da interface exige entregador elegível e envia sua versão. Troca concorrente, desativação ou perda de unidade exigem revisão; a versão integra a idempotência. Problema/correção bloqueia nova escolha/encaminhamento até corrigir e reconferir. A escala automática não substitui uma escolha já persistida. Chamadores internos antigos sem expectedCourierVersion mantêm compatibilidade explícita, conforme DEC389.

## Validações

- **372 testes aprovados em 23 arquivos**, combinando a regressão com reexecuções dos arquivos afetados. Inclui as duas suítes corrigidas, conferência/correção, funções/unidade, catálogo e presencial/encomendas, escolha concorrente, disponibilidade, recebimento, saída, finanças, custódia/complemento, filas, jornadas, Produção e componentes compartilhados.
- A primeira regressão em paralelo ao build teve quatro falhas de tempo/limpeza no frontend; os dois arquivos passaram integralmente com um worker (30/30). Uma regressão financeira mostrou que o bloqueio de fundo precisava ficar restrito à conferência obrigatória; corrigido e comprovado com os 39 casos do backend. As verificações finais de elegíveis acrescentaram dois casos presenciais/encomendas, totalizando 372 aprovações únicas. Nenhum timeout ou asserção foi afrouxado.
- TypeScript e npm run build aprovados; ESLint dos oito arquivos TS/TSX alterados sem erros ou warnings. Aviso de tamanho do bundle anterior permanece.
- Prévia isolada com componentes reais e dados fictícios, sem alterar pedidos: confirmação, diálogo com dois entregadores, nome/edição, encaminhamento e encerramento da etapa. Dia em 360 px e noite em 320 px com zoom; Grade/Lista continuam canônicos. Capturas em qa389/prontos-dia-360-lista.png, escolha-dia-360.png e prontos-noite-320-zoom.png.
- Backup SQLite consistente: integrity_check=ok, 94.359.552 bytes e 14 operadores existentes. Dry run e ativação local aprovados em http://127.0.0.1:3210, sem schema/índices/codegen e sem alterações de configuração ou fontes protegidas.
- npm run guard:all aprovado: baseline, decisões/fontes ativas, allowed/protected, staging vazio, copy, catálogo e primitivos. Verificação final de TypeScript aprovada após os dois casos adicionais de presencial/encomendas.
- Verificação pós-ativação: os 14 operadores e 50 documentos operacionais são idênticos ao backup, integrity_check=ok. O endereço mobile http://192.168.1.134:5173/ respondeu HTTP 200. Nenhum pedido real foi usado para QA. Prévia temporária encerrada e viewport restaurado.

Evidências externas: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa389/ (verified-tests.json, lint.json, build.log, final-typecheck.log, scope-proof.json, guard.log e capturas) e activation389/ (backup e provas de ativação/dados).

Sem staging, commit, push ou publicação externa. Alterações anteriores preservadas conforme a linha de base.
