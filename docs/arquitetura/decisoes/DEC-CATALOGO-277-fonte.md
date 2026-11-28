# DEC-CATALOGO-277 — confirmação mobile do PDV

Status: approved_later. Fonte: solicitação e screenshot do usuário em 06/10/2026.

## Aprovação e evidência verificável

> excelente! verifique essa confirmacao de pedido, pelo pdv nao esta dando certo, nao conclui. identifique e corrija me dando o feedback antes de seguir para a proxima etapa

Screenshot: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0c17beb9-65e8-4a26-9924-65c52dcb3412.jpg`. A Sacola está sobre o formulário Dados do Delivery; o botão Salvar Dados aparece atrás dela. Pedido com Pizza M - Tradicional e retiradas, total R$ 50,00.

Código verificado antes da alteração: `src/pages/venda/page.tsx`, função `openReview`, abre `showDeliveryModal` quando faltam dados sem fechar `mobileBag`. A Sacola usa `OperationalDialog`, acima do formulário legado `ModalDadosDelivery` (`z-50`). Os dois diálogos permanecem montados. `handleSalvarDadosDelivery` abre a revisão após salvar; seu `finally` apaga a intenção de confirmar mesmo quando o salvamento falha.

## Correção autorizada

1. Ao precisar dos dados de entrega, fechar a Sacola antes de abrir o formulário. Manter apenas uma etapa visível por vez: Sacola → Dados do Delivery → revisão explícita → confirmação. Fonte: screenshot, solicitação e DEC-CATALOGO-261 (revisão antes do envio).
2. Conservar a intenção de revisão após falha no salvamento para que a nova tentativa complete o mesmo fluxo. Ao cancelar o formulário, limpar essa intenção. Não despachar automaticamente ao salvar dados.
3. Verificar no teste integrado da interface com backend isolado: dados inicialmente ausentes, formulário acessível, nova tentativa após falha, revisão com endereço salvo e confirmação efetiva sem duplicação. Preservar receita, quantidades, removidos, adicionais, preço, auditoria e encaminhamento existentes.
4. Preservar componentes, apresentação, regras comerciais/financeiras, autenticação, unidades, configurações e todos os dados existentes. Sem redesign do formulário legado ou alteração das APIs nesta correção. Não avançar o checklist antes de devolver o diagnóstico e as validações ao usuário.

## Preservação

Baseline anterior e arquivos permitidos copiados para `%TEMP%/alvorada-277-before`; baseline oficial capturada após o contrato e antes das alterações funcionais. Sem staging, commit, push ou envio de pedido de teste na base operacional.

## Execução e validações — 06/10/2026

1. Reprodução antes da correção: cinco testes anteriores aprovados e dois novos reprovados, evidenciando a Sacola ainda aberta sobre o formulário e a ausência de revisão após falha/nova tentativa de salvar.
2. Correção funcional restrita a `src/pages/venda/page.tsx`: fechar a Sacola ao abrir os dados obrigatórios; limpar a intenção de revisão somente após sucesso, preservando-a durante falha. Campos, componentes, preços, validações, APIs e estados comerciais existentes mantidos.
3. Resultado final: 7/7 testes integrados aprovados em `src/pages/venda/cart.test.tsx`, com Convex isolado. Fluxo mobile comprova uma tela de cada vez, endereço salvo apresentado na revisão, pedido ainda aberto antes da confirmação e `enviado_producao` após confirmação, um único evento de envio e montagem/total preservados. Cobertura anterior mantém revisão concorrente, edição, exclusão, quantidade e recuperação idempotente após resposta perdida.
4. `npm run build`, `npm run lint` e `npm run guard:all` aprovados. Aviso pré-existente do tamanho do bundle permanece; não é falha de compilação. Logs: `%TEMP%/alvorada-277-tests.log`, `alvorada-277-build.log`, `alvorada-277-lint.log` e `alvorada-277-guards.log`.
5. Ambos os previews responderam HTTP 200 com a versão corrigida de `src/pages/venda/page.tsx`: desktop `http://127.0.0.1:5173` e mobile `http://192.168.1.41:5175`. Sem alteração/redeploy do backend ou teste de envio na base operacional. Comparação de hashes em `%TEMP%/alvorada-277-before/file-audit.json`: zero arquivo fora do escopo, branch/HEAD preservados e staging vazio. Checklist seguinte mantido para depois do feedback desta correção.
