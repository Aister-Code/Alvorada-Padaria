# Destino no retorno e formulário acima do teclado

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-394** e **DEC-CATALOGO-386**. Fonte humana e aprovação: [DEC-CATALOGO-394-fonte.md](DEC-CATALOGO-394-fonte.md).

## Resultado

O ícone Retornar etapa do resumo deixa de priorizar silenciosamente um item em preparo quando há outros destinos disponíveis. O seletor apresenta somente a união dos setores retornados pelos leitores já autorizados: itens em preparo no setor de origem e etapas concluídas elegíveis. Se um setor contiver mais de um caminho, o operador escolhe o item em preparo ou Retornar itens prontos antes da confirmação existente. Um único caminho segue diretamente para essa confirmação. Selecionar setor ou item não grava, não marca Corrigido e não libera pedido.

ReturnDestinationChoices foi extraído do seletor existente de ReturnDialog, preservando classes, marcadores quadrados, estados e leitura dia/noite. Os dois seletores usam esse mesmo componente. Não há variante visual equivalente local. A confirmação por item agora identifica seu setor de destino; motivo obrigatório, Manter/Retornar, revisão, idempotência e autorização gerencial continuam exigidos. Os eventos seguem no Histórico do pedido.

Os consumidores de OrderActionsMenu e SummaryPreparationReturn recebem a escolha compartilhada em grade e lista. Os controles específicos por item conservam seu único setor permitido e mostram esse destino na confirmação. Nenhum setor sem trabalho correspondente é inventado. As restrições de saída, entrega, serviço, pagamento, unidade e sessão são mantidas no backend. O fluxo Corrigido e nova conferência da DEC386 permanece; escolha de destino não concede autorização para retornar uma etapa.

## Registrar problema e solução

O formulário inline de DispatchControl agora revela o campo ao abrir, sem gravar ou forçar foco/teclado. O foco e as mudanças de visualViewport/resize ajustam a rolagem do contêiner que contém o pedido, considerando os limites realmente visíveis. A geometria já usada no checkout foi reutilizada sem alteração. Campo e Salvar são mantidos juntos quando couberem; caso contrário, o campo é priorizado. O espaço adicional abaixo do formulário existe somente durante a edição e acompanha o espaço ocupado pelo teclado. Fechar remove listeners e frames; fechar o teclado remove o espaço.

Registrar solução recebe o mesmo ajuste por compartilhar esse formulário. O comportamento alcança os consumidores do controle compartilhado, nos temas dia/noite. Os demais formulários modais de problema já usam OperationalDialog com tratamento de visualViewport e não foram redesenhados. Fonte, copy, confirmação, descrição preenchida e handlers de salvamento foram preservados.

## Validações

- **255 testes aprovados no resultado consolidado, em 10 arquivos**. Incluem seleção de destino, caminhos de itens em preparo/prontos, confirmação, revogação com seletor aberto, despacho, conferência/escolha de entregador, correção, geometria do checkout, contratos do cardápio e os dois backends de retorno. Evidência: consolidated-tests.json combina oito suítes de regression-tests.json, os dez testes de preparation-serial.json e os 57 de return-ui-final.json.
- Os quatro testes de teclado verificam abertura sem roubar foco, visualViewport com resize/pan, campo e próximo botão dentro da área visível, prioridade do campo quando os dois não cabem, ausência de salto desnecessário, fallback sem visualViewport, restauração e limpeza ao fechar.
- A regressão ampla teve um timeout de cinco segundos no teste antigo de repetição de retorno; uma primeira repetição teve timeout em outro caso presencial. A execução completa final da mesma suíte, isolada de outras verificações, aprovou seus dez testes; os dois casos interrompidos passaram em aproximadamente 1–2 segundos. Não houve aumento de timeout, mudança de asserção, edição do backend ou de suas suítes. Logs preliminares preservados.
- Prettier e ESLint dos oito arquivos TS/TSX alterados aprovados, zero erros e zero avisos.
- O primeiro build identificou a opção exact, não aceita na tipagem de getByRole, em dois seletores dos testes novos. A opção redundante foi removida; a comparação exata por nome já é o comportamento padrão. Os mesmos 57 testes passaram novamente. Diagnóstico anterior preservado em build-typecheck-before.log.
- npm run build aprovado, incluindo TypeScript e Vite. Avisos de comentários de dependência e tamanho do bundle permanecem em build.log; nenhuma configuração foi alterada para silenciá-los.
- Prévia isolada com componentes reais e transporte simulado: seleção dos setores, escolha entre item em preparo e itens prontos, confirmação com setor/motivo e botão Retornar bloqueado sem motivo. Manter fechou sem gravação.
- Na prévia do formulário, a altura visível foi reduzida de 820 para 430 px com o campo focado. Modo dia em 360 px: campo de y=264,25 até 360,25 e Salvar até 418,25. Modo noite com zoom em 320 px: campo de y=264,13 até 360,13 e Salvar até 418,11. Ambos dentro dos 430 px. Conteúdo e largura disponível iguais, sem rolagem horizontal. É simulação de viewport/teclado, não teste físico de Android.
- Módulo atualizado no Vite respondeu HTTP 200. Navegador temporário fechado, viewport restaurado e servidor isolado 5194 encerrado após verificar seu processo. Nenhum pedido real usado na prévia.
- Comparação normalizada confirmou os mesmos handlers de despacho/recebimento, save do retorno por item e submit do retorno de setor, além de DispatchRows integralmente igual. Evidência: behavior-preservation.json.
- Auditoria de hashes, HEAD e staging em scope-proof.json. Fechamento por npm run guard:all, com resultado em guard.log: baseline, contrato, decisões ativas/fontes, escopo, protegidos, staging, copy, catálogo e primitivos.

## Preservação

Backend, schema, dados, autenticação, dependências e configuração protegidos. Permissões e confirmações mantidas. Comunicação externa em espera: nenhum envio real, push, publicação, HTTPS/túnel/hospedagem ou deploy. Sem staging, commit ou push.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa394/ — source-before.json, before/, status-before.txt, targeted-tests.json/.log, regression-tests.json/.log, preparation-rerun.json/.log (preliminar), preparation-serial.json/.log, consolidated-tests.json, lint.json, build.log, guard.log, behavior-preservation.json, scope-proof.json, visual-proof.json, setor-dia-360.png, problema-dia-altura-430.png e problema-noite-320-zoom-altura-430.png.
