# DEC-CATALOGO-392 — Entregador com nome, situação atual e ações

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Proposta da resposta anterior: “A linha Entregador serve para consultar o responsável, permitir a troca autorizada e registrar problemas. Ela ficou extensa porque também apresenta etapas concluídas. Recomendo deixar apenas nome, situação atual e ações, concentrando os acontecimentos anteriores em Histórico do pedido.” Registrada também em 391-validacao.md, seção Sentido da linha Entregador.

Aprovação explícita subsequente: “Aprovado, simplifique a linha Entregador para nome, situação atual e ações, deixando os eventos no Histórico do pedido, em todos os elegíveis, dia e noite, mantendo permissões, confirmações e comunicação externa em espera.”

## Evidências locais e alcance

- DispatchPanel.tsx:127–591 contém DispatchControl/Control, com contexto e limites canônicos: escolhe escopo delivery ou atendimento pelas funções atuais; recebe antes de sair; reutiliza CourierAssignment, problemas/solução, recebimento e saída. O corpo completo mostra Delivery, timeline, conferente/data, retorno/autor/data e nome repetido. A seção Entregador em DispatchRows:824 já tem resumo nominal e Histórico do pedido separado em 842/DispatchOrderHistory:1351.
- CourierAssignment.tsx:18–160 é o seletor canônico de Escolher entregador/ícone de alterar, com callbacks/versionamento/idempotência. Reusar seu ícone e diálogo, permitindo omitir somente o nome visual quando o host já o mostra; default preserva os demais consumidores.
- CatalogReceptionPanel.tsx:198 usa o mesmo DispatchControl completo no atendimento de pedidos do cardápio e conserva seu histórico próprio. Simplificação no controle compartilhado alcança esse consumidor sem variante visual local.
- DispatchRows é compartilhado por Delivery/Entregas, filas de Prontos, A caminho e Entregues e origens catálogo/presencial; encomendas vinculadas à entrega entram no fluxo comum. encomendas/page.tsx:499 e FinanceQueue.tsx:439 usam receiptOnly, já enxuto, sem sequência histórica; preservar estes CTAs. Caixa, pagamento, retirada e mesa não ganham ações ou resumos de entregador indevidos.
- OrderHistoryPrelude e DispatchTimeline em apresentação history já mostram os fatos registrados; DispatchEvents mantém paginação, descrição, autor e horário. Não criar eventos, apagar auditoria ou refazer consultas privadas com a seção retraída.

## Implementação aprovada

1. No corpo completo, apresentar nome uma única vez no resumo/controle nominal e situação atual concisa; remover faixa de etapas, dicas genéricas, cabeçalho Delivery repetido e autoria/data de fatos passados. A linha expandida reutiliza a superfície existente, sem cartão adicional dentro dela. Histórico do pedido conserva timeline, eventos, conferência, impressão e fatos já disponíveis, com o rótulo uniforme no controle autônomo.
2. Projetar situação somente dos dados consultados, sem escrever estado: cancelado → Pedido cancelado; finalização factual → Concluído; volta factual → Retorno confirmado; sem atribuição → Aguardando entregador; em rota → A caminho; entregue → Entregue; atribuído sem recebimento atual → Aguardando recebimento; recebimento atual confirmado → Aguardando saída. Problema ativo conserva descrição/aviso e bloqueios existentes. São rótulos de leitura sobre fatos atuais, não novas etapas de negócio.
3. Em DispatchRows, usar a expansão controlada já oferecida por InlineOrderSection: nome da projeção leve no cabeçalho retraído; ao abrir, ocultar esse resumo e mostrar uma única vez o nome atual da consulta já existente de DispatchControl. Isso conserva a atualização do nome mesmo quando a lista permanece com uma fotografia anterior, sem consulta nova nem nome duplicado. O ícone mantém o nome no rótulo acessível. Nos consumidores autônomos, o próprio corpo mostra o nome. Nenhuma decisão ou situação de outro pedido pode ser usada para o resumo.
4. Manter exatamente as condições atuais de escolha/troca, registrar problema/solução, receber, sair, confirmar entrega, retorno de cancelado, retorno à loja e finanças. Os handlers, escopo, versões, motivos, confirmações e autorização gerencial de retorno não mudam. receiptOnly e CTAs principais não recebem eventos nem ações duplicadas.
5. Cobrir dia/noite, mobile/zoom, atualização reativa e retorno de fase. Verificar nome único, ausência de eventos no resumo, eventos acessíveis e paginados apenas no histórico, nenhuma escrita ao abrir, problema e permissões/recebimento/saída intactos. Reutilizar InlineOrderSection, EditIconButton, CourierAssignment, tokens e históricos canônicos.

## Preservação e validação

Somente UI compartilhada, testes correspondentes, contrato e documentação. Backend, dados, auth, schema, push, configurações, dependências, usuários e senhas ficam protegidos. Manter comunicação externa em espera: sem mensagens/push, hospedagem, HTTPS/túnel ou deploy. Sem staging, commit ou push.

Antes das alterações funcionais, salvar hashes da árvore e cópias dos permitidos, registrar DEC392 e capturar baseline. Executar testes de despacho, seletor, conferência, histórico e consumidores elegíveis, lint/build e npm run guard:all. Verificar preservação de handlers/escopo e hashes fora da lista permitida. Validar interface com dados fictícios e transporte isolado, sem pedidos reais.
