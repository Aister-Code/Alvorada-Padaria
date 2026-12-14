# Contratos do cardápio, montagem da Ajuda e escolha do entregador

Data: 19/10/2026. Decisão da tarefa: **DEC-CATALOGO-391**. Referências preservadas: **DEC-CATALOGO-338**, **DEC-CATALOGO-341**, **DEC-CATALOGO-343**, **DEC-CATALOGO-352** e **DEC-CATALOGO-389**. Fonte humana e escopo em [DEC-CATALOGO-391-fonte.md](DEC-CATALOGO-391-fonte.md).

## Resultado

As quatro expectativas antigas de page.contract.test.tsx foram alinhadas às implementações já aprovadas, sem editar a página nem seus componentes visuais. A geometria da Ajuda é lida do CatalogFooterHelp; a entrada de atendimento confere o chat ERP e a ausência de abertura de WhatsApp; o fechamento é conferido no HeaderSurfaceCloseButton compartilhado, com import/reexport e acessibilidade; a edição confere o default de editActionLabel, suas apresentações responsivas e o callback de salvar. Delimitações de trechos receberam marcadores reais e verificações de existência, evitando expectativas satisfeitas por slices vazios ou indevidamente amplos.

Os 23 cenários de catalogHelp.test.tsx conservam nomes, asserções e tempos. A montagem agora fornece um contexto de chat simulado e estável, correspondente à fronteira que App.tsx já fornece no aplicativo. CustomerChatEntry e NativeChatAlerts reais continuam montados; consultas de catálogo permanecem simuladas e nenhuma conexão de chat foi ativada para testar as superfícies.

O controle compartilhado CourierAssignment passou de **Designar entregador** para **Escolher entregador** no botão e no diálogo. O sucesso confirmado informa **Entregador escolhido.** e o erro genérico usa o mesmo vocabulário. A comparação com o arquivo anterior, seguida da mesma formatação, comprova que o único delta de código executado é a substituição desses quatro textos. Escolha com um único elegível, revisão, idempotência, condição de disponibilidade, destino, confirmações, retorno e permissões permanecem idênticos.

## Sentido da linha Entregador

DispatchPanel.tsx monta a seção Entregador com o nome do responsável no resumo e um DispatchControl dentro da área expandida. O controle reúne situação atual, andamento compacto quando elegível, escolha/troca autorizada e registro de problemas. O histórico completo fica na seção separada Histórico do pedido. A expansão parece repetitiva porque também apresenta fatos de etapas já concluídas e repete informações do responsável.

A pergunta foi respondida com a proposta de manter nessa área apenas nome, situação atual e ações disponíveis, concentrando os acontecimentos anteriores no Histórico do pedido. A estrutura dessa seção não foi alterada nesta tarefa: a aprovação recebida solicita as correções dos testes e a simplificação do termo, enquanto pergunta a finalidade da linha. Nenhum fato de auditoria ou ação foi removido.

## Verificações

- **189 testes aprovados em dez arquivos, zero falhas.** Incluem os **69 contratos**, os **23 casos da Ajuda**, 12 de contato/chat, seis de edição de produto, nove de controles de ação/Ajuda, cinco de identidade e substituição da sacola, cinco de escolha de entregador, 44 de despacho e 16 de conferência/escolha antes do encaminhamento.
- Comparação dos relatórios anteriores com os finais confirma os mesmos 69 contratos e os mesmos 23 cenários da Ajuda, agora todos aprovados. Nenhum caso foi removido, ignorado ou marcado como pendente; nenhum timeout foi aumentado. A regressão inclui modos dia/noite, seleção antes de encaminhar, impedimentos, ausência de autorização, idempotência, concorrência, callbacks de salvar e voltar sem salvar.
- Prettier e ESLint dos seis arquivos TS/TSX alterados aprovados, sem erros ou avisos.
- npm run build aprovado, incluindo TypeScript. Permanece o aviso anterior do Vite sobre tamanho de bundle; não houve mudança de dependências nem configuração para silenciá-lo.
- npm run guard:all aprovado: linha de base, fontes/decisões ativas, escopo, arquivos protegidos, staging, copy, fonte física do catálogo e primitivos canônicos. Verificação repetida após fechar este relatório.
- Preview local do módulo CourierAssignment respondeu HTTP 200, com Escolher entregador e sem o texto anterior. Verificação de texto servido, sem alegar inspeção física de pixels no celular.
- Hashes completos da árvore anterior e cópias dos arquivos permitidos preservados antes da edição funcional. Auditoria confirma ausência de mudança fora do escopo, HEAD preservado e staging vazio. A página do cardápio, ProductSheet, controles canônicos, backend, autorização, configuração e notificações permanecem preservados.

## Comunicação e evidências

Comunicação externa mantida em espera. Nenhum envio de mensagem/push, ativação de HTTPS/domínio/túnel/hospedagem ou deploy de backend. Nenhum pedido real, usuário ou senha foi alterado. Sem staging, commit ou push.

Evidências locais: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa391/ — source-before.json, before/, targeted-tests.json, regression-tests.json, testcase-preservation.json, runtime-preservation.json, lint.json, build.log, guard-pre-report.log, guard.log e scope-proof.json.
