# DEC-CATALOGO-444 — Atendimento direto em Balcão/Mesas

## Fonte humana verificável

O usuário pediu: “vamos enxugar o processo de autorizacoes [...] sem autorizacoes fora da parte financeira [...] atendimento ao publico”. Solicitou linha do tempo do pedido de balcão destinado à mesa com X-salada, Coca-Cola 600 ml e leite de caixinha; retirar alface durante produção, trocar Coca por Fanta e adicionar um leite.

A proposta seguinte foi aprovada literalmente: **“Aprovado, registre a decisão e implemente esse fluxo sem autorizações fora da parte financeira, com valores automáticos e histórico enxuto, dia e noite. Atualize o preview mobile para testarmos passo a passo.”**

## Fluxo aprovado

1.  PDV → Mesa: atendente abre pedido e encaminha o preparo.
2.  Produção → Preparo: chapeiro inicia o X-salada.
3.  Mesas → Pedido: garçom/atendente registra sem alface; alteração chega diretamente ao preparo e afeta somente o item alterado.
4.  Na mesma conta: troca Coca por Fanta e aumenta leite de 1 para 2, pelos preços cadastrados, total automático.
5.  Mesas: atendente entrega bebidas com Concluir e entregar; execução e entrega são fatos explícitos.
6.  Preparo: chapeiro conclui X-salada sem alface, encerrando a execução da correção.
7.  Mesas: garçom entrega o X-salada e registra servido.
8.  Caixa: operador recebe pagamento atualizado.
9.  Mesas: atendente confirma saída; liberar mesa só sem outras contas abertas.

## Regras de implementação e precedência

1. No fluxo presencial de Balcão/Mesas, funcionários com acesso operacional existente podem salvar alterações ordinárias de item/receita/observação, troca e quantidade diretamente, inclusive após preparo ou serviço antes do pagamento. Não exigir senha, aprovador ou ciência gerencial intermediários. Esta decisão substitui os trechos das DEC343/436 que exigiam gerente ou aprovação só por haver preparo concluído, dentro deste fluxo. Preservar as demais regras das decisões anteriores.
2. Preços automáticos são os resolvidos pelo servidor para novas configurações/adições; manter preços factuais já registrados nas linhas preservadas. Nunca aceitar preço manual como preço oficial enviado pelo navegador. Preço manual/desconto e alterações envolvendo pagamento recebido, venda, estorno, reembolso, conciliação ou fechamento financeiro conservam suas regras financeiras. Receber pagamento normal continua no acesso próprio do caixa, sem nova aprovação gerencial.
3. Não remover autenticação, isolamento de unidade, atribuição de posto, elegibilidade do executor, validação de mídia, revisão/fingerprint, idempotência ou regras financeiras. Escopo desta aprovação: jornada presencial Balcão/Mesas. Não ampliar acesso do entregador ou unidades, nem alterar login/perfis ou cenários de Delivery.
4. Correção de preparo presencial segue diretamente à pessoa/posto, sem autorização gerencial, inclusive para tarefas operacionais antigas ainda pendentes. Não apagar fatos antigos de autorização nem marcar autorização fictícia. Corrigido encerra o que falta corrigir; entrega pendente deve permanecer claramente distinta, sem continuar intitulada A corrigir. Histórico preserva execução, entrega, solicitante e substituições factuais.
5. Usar os componentes canônicos existentes, campo/mídias já aprovados, feedback de sucesso e proteção contra envio repetido. Dia/noite e escala permanecem canônicos. Preparo alterado não pode invalidar silenciosamente outros itens nem pendências; revisar tarefas vinculadas ao item se a edição tornaria sua identidade obsoleta.
6. Histórico conciso mostra ação concreta, item/quantidade antes/depois, colaborador, horário e tela factual de origem; registrar valores antes/depois sem duplicar solicitação/aprovação automática na apresentação. Detalhes e registros técnicos originais continuam preservados. Não mostrar Aprovação/Autorização em alterações operacionais diretas novas.
7. Preview com componentes reais e cenário demonstrativo passo a passo, X-salada/Coca/Fanta/leite, atores e preços claramente de teste; todas as escritas operacionais reais bloqueadas. Não operar dados reais ou #000007/#000008. Usuário confere esta etapa antes de avançar.

## Evidências e limites

Fontes locais: convex/operations/changes.ts (canSaveDirect/submitChange/apply), correctionTasks.ts (createCorrectionTask/taskView), componentes OrderChanges/OrderCorrectionTasks, histórico e operação presencial existentes. Linha de base externa em C:/Users/aiste/AppData/Local/AlvoradaERP/qa444/before.json. Registrar verificação final em 444-validacao.md e executar npm run guard:all. Sem staging, commit, push, migração ou alteração real de atendimento.
