# DEC-CATALOGO-395 — Retorno integrado a Correções e nome sem repetição no expandido

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Após a constatação nesta conversa de que o retorno pelo ícone não cria pendência em Correções, foi recomendado conectar esse retorno ao ciclo: aviso em Correções → Corrigido no setor → nova conferência.

Aprovação explícita: “Aprovado, integre o retorno pelo ícone a Correções → Corrigido → nova conferência, em todos os elegíveis, dia e noite, mantendo permissões, confirmações, autorização gerencial e comunicação externa em espera. obs esta aparecendo o nome do entregador acima do conferido e recebido no modo espandido, verifique tbm os elegiveis e corrija por favor”.

## Evidências locais

- returns.ts:341–381 reabre conferência e invalida provas anteriores, sem criar correção; applySectorReturn também é usado internamente por conferenceCorrections.ts:311 para autorizar problema já encaminhado. Não duplicar essa pendência.
- preparationReturns.ts:214–239 apenas invalida correções já existentes. Itens retornados já têm setor/posto factual e versão; criação de pendência deve acontecer na mesma transação, depois de todos os bloqueios e antes da operação idempotente ser concluída.
- conferenceCorrections.ts:34–169 resolve posto, filtra visibilidade e autorização, exige preparo concluído para Corrigido. fulfillment.ts:298 cria a conferência respeitando o responsável padrão, e :1003 bloqueia confirmação/liberação enquanto houver correção pendente. Correções e Central já projetam essas pendências; ProductionBoard mantém Correções com item ampliado.
- DispatchPanel.tsx:420 mostra nome em receiptOnly mesmo quando a seção Entregador do DispatchRows já está visível. OrderSummaryCard fornece detailsOpen pelo contexto canônico. FinanceQueue e encomendas usam receiptOnly sem seção nominal equivalente; não apagar sua única identificação. Cartão cancelado usa footerLabel e também exige omissão quando sua seção já está visível.

## Aplicação aprovada

1. Integrar ambos comandos públicos do ícone (retorno por setor e por item em preparo) à mesma persistência de Correções. Criar pendências somente para os itens efetivamente retornados; Conferência usa os itens da revisão encaminhada ao posto de separação. Usar setor e posto factuais, motivo e autor do retorno. Reutilizar pendência ativa do mesmo item/destino e invalidar Corrigido anterior; conservar demais itens e eventos históricos. O retorno executado pela gerência já fornece a autorização necessária, sem uma segunda autorização idêntica.
2. Preservar applySectorReturn interno do fluxo Autorizar retorno para não criar pendências adicionais. Replays dos comandos públicos retornam o resultado anterior sem duplicar correções ou avisos. Operação e pendência são atômicas. Criar conferência se ainda não existir, preservando a designação padrão; tornar obrigatória a conferência deste novo ciclo quando necessário, sem alterar pedidos históricos sem novo retorno, valores ou fatos financeiros.
3. Reutilizar Correções/central e canCorrectIssue; Corrigido exige posto/função/unidade/sessão atuais e preparo concluído, não libera pedido. Todas pendências corrigidas na revisão atual → Pedido reconferido por conferidor autorizado/gerência → encaminhamento próprio do destino. Mesmos bloqueios de financeiro, saída, serviço, cancelamento e concorrência dos comandos atuais; não ampliar permissões.
4. Itens fora da revisão atual conservam a avaliação gerencial já existente para item alterado, sem conceder acesso novo ao posto. Histórico conserva motivos anteriores e novo retorno. Não migrar nem corrigir pedidos reais para QA.
5. Onde há seção Entregador visível, ocultar só o nome redundante do rodapé com o cartão expandido, incluindo lista e cancelados; manter identificação na seção e no resumo de grade recolhida. Preservar nome nos consumidores onde é a única identificação. Reutilizar contexto e rótulo canônicos; não mudar CTAs, recebimento, confirmação ou autorizações.

## Validação e preservação

Capturar baseline/hashes antes de editar produto. Validar fluxo real de retorno, aviso autorizado, preparo, Corrigido, reconferência e liberação; múltiplos itens/setores, repetição, concorrência, unidade/posto, retomada, retorno à conferência e origens catálogo/presencial/encomendas. Conferir nomes nos dois temas e layouts, expandido/recolhido, e consumidores sem seção equivalente. Lint, tipos/build e npm run guard:all obrigatórios.

Ativação somente local, após testes, backup SQLite consistente e dry run, preservando dados/operadores/configuração privada e arquivos gerados. Sem novo schema/índice, codegen, comunicação externa, push real, publicação, HTTPS/túnel/hospedagem, staging, commit ou push. Fontes de ativação local anterior: 386-validacao.md e 390-validacao.md.
