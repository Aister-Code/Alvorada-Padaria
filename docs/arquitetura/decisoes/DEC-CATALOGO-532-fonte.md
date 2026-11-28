# DEC-CATALOGO-532 — Ficha, correção e conferência objetiva

Status: approved_later. Fonte: aprovação humana nesta conversa em 01/11/2026, “implemente”, seguida de “Autorizar contrato e baseline da DEC532”. Registro verificável: evidência externa `qa-conferencia-532/aprovacao.md`, referenciada no contrato.

1. Print `codex-clipboard-1eedd53d-0b84-433c-8ee1-d8e770f1ea15.jpg`: manter apenas Adicionar itens e ação principal na linha de CTAs. Escolha de entregador, troco, status e correção em largura integral, fora da coluna do botão. Preservar o pagamento na posição aprovada.
2. Print `codex-clipboard-fd538712-fbfc-4e55-9742-d6c92c62f7cd.jpg`: nomear a fila A corrigir. Após concluir, abrir o pedido no módulo e etapa atuais, expandido e alinhado pelo cliente. Voltar sem concluir preserva a origem e seus filtros/rolagem.
3. Print `codex-clipboard-c4f0c913-61d1-4969-b2e1-9f920d01ae53.jpg`: substituir texto genérico por itens reais, quantidade destacada e quadrados canônicos. Mostrar o problema objetivo, manter retiradas, adicionais e observações organizados. Confirmar somente após os checks necessários.
4. Não alterar autorizações, responsáveis, idempotência, versões, histórico, valores, troco ou etapa do pedido por efeito visual. Corrector e conferente continuam ações distintas quando exigido pelo backend.
5. Aplicar aos caminhos antigos e atuais de Delivery, Balcão, Mesas e Encomendas, mobile/desktop e dia/noite. Preservar integralmente a DEC531 e arquivos sem relação. Sem staging, commit ou push.

Verificação visual do retorno: a seleção pesquisada de `ServiceJourneyQueue` repassava `context` (campo de avisos) ao renderizar a ficha em `DispatchRows`, chegando a uma consulta que não aceita esse campo. Limitar o scope a credential, unit e mode nessa fronteira faz parte do retorno/navegação aprovado; o scope de avisos permanece separado. Registros em `qa-conferencia-532/navigation-scope.md`, com controles anteriores arquivados e entradas originais da baseline intactas. `OrderSearchContext.ts` foi inspecionado e permaneceu sem alteração.
