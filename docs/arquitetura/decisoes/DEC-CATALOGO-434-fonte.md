# DEC-CATALOGO-434 — Contagem por setor desde a etapa inicial e revisão de A corrigir

## Fonte humana aprovada — 22/10/2026

“Aprovado, registre a decisão e corrija a contagem do Delivery para incluir os pedidos do PDV desde a etapa inicial, dia e noite. Preserve esse visual e atualize o preview mobile para eu conferir antes de seguirmos. obs: o pedido só deve ser considerado a partir do momento que é atrelado a um dos setores, delivery, balcao, mesas ou encomendas, assim nao teremos incoerencias. o q vc avalia? obs 2:verifique se no a corrigir existe alguma inconsstencia e me de o feedback aqui antes de continuarmos.”

Screenshot humano: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-567c6ed5-6bfa-458b-bccc-a620f9de705a.jpg. Evidência de código: convex/dashboard/summary.ts contava PDV Delivery apenas em ready/delivery/completed; convex/catalog/tracking.ts repetia esse corte. Consulta local somente leitura na conversa anterior encontrou seis solicitações de catálogo aceitas e um pedido PDV de modalidade delivery ainda aberto. O registro PDV não é concluído nem imagem ilustrativa.

## Regras

1. Contar pedido somente após vínculo factual a Delivery, Balcão, Mesas ou Encomendas. Carrinho/registro com modalidade sem setor reconhecido não integra o total. Reutilizar classificação canônica existente; não atribuir modalidade por aproximação, nome, cor ou origem.
2. No Delivery da Matriz, pedido PDV delivery aberto/reaberto integra Recebidos; enviado/em produção integra Em preparo; demais etapas mantêm jornada canônica e exclusão de cancelados. Encomenda ainda agendada permanece em Encomendas e não vira Delivery antecipadamente. Não duplicar uma mesma origem na contagem.
3. Aplicar o mesmo critério nos resumos da principal e do Atendimento e no total geral elegível. Quando necessário, reutilizar filas/cartões canônicos para acesso aos pedidos das etapas iniciais, sem criar visual local ou antecipar aceite/produção/conferência. Fonte desconhecida nunca vira zero.
4. Preservar integralmente visual aprovado DEC432, dia/noite, Lista/Grade, cabeçalho, rodapé, paleta, escala, botões e avisos. Nenhuma nova variação visual autorizada nesta tarefa.
5. Auditar A corrigir com consulta somente leitura dos fatos locais e testes das regras canônicas de visibilidade, agrupamento, encerramento e autorização. Informar inconsistências antes de continuar; esta revisão não autoriza encerrar, dar ciência, corrigir, excluir ou reescrever pendências reais. Ajuste adicional de regra ou fluxo não aprovado deve ser relatado como proposta.
6. Atualizar preview mobile, informar conclusão 434.01 Contagem, 434.02 Auditoria A corrigir e aguardar conferência antes de Agenda/novo setor. Agenda DEC433 permanece reservada e não é implementada aqui.

## Auditoria e limites

Baseline anterior e contrato preservados em C:/Users/aiste/AppData/Local/AlvoradaERP/qa434/before.json e previous-*. Registrar contrato antes de editar produto e capturar baseline obrigatório. Sem staging/commit/push nem mudança de credenciais, schema, permissões, pagamentos ou dados reais. Aplicação das funções apenas no backend local já em execução, sem reiniciá-lo. Verificar testes relevantes, tipos/build, lint/formatação, guard:all, escopo e prévia dia/noite.
