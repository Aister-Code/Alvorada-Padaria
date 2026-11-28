# DEC-CATALOGO-470 — cartões compactos e destaque de rascunho

## Aprovação humana verificável

Pedido: “pra nao ocupar espaco de mais uma linha abaixo do nome ... uma borda de cor diferente e o destaque com a palavra rascunho na caixa do preço ... inserir no espaço jah existente apenas nos rascunhos ... o horario poderia esta no frente do numero do pedido”. Correção: “o traço vertical, conforme outras divisoes que jah temos feitas”.

Aprovação explícita: “excelente, implemente em todos os elegíveis: número e horário com divisória vertical, e borda âmbar com Rascunho na caixa do preço apenas nos rascunhos. mostre o resultado no mobile”.

Fonte visual aprovada: [proposta literal](470-proposta-aprovada.html), cópia de `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/rascunho-card-compacto.html`. Captura verificável no mesmo diretório: `rascunho-card-compacto.png`.

## Implementação autorizada

- Reutilizar OperationalOrderHeading e OrderSummaryCard nos consumidores operacionais: nome preservado, número e horário agrupados com divisória vertical estrutural. Preservar prefixo/sufixo factual de Mesas, datas de dias anteriores, escala de leitura e modo claro/escuro. Sem separador se número ou horário não existir; permitir quebra do grupo temporal em espaços insuficientes para preservar a data inteira.
- Passar a classificação factual `order.draft` de Presencial ao cartão canônico. Somente rascunhos usam borda âmbar e a palavra Rascunho no lugar de 0 itens na linha já existente do resumo de preço, com tonalidade âmbar suave. Não inferir rascunho pelo total nem modificar status, pagamentos ou contadores. Remover o antigo rótulo inferior redundante no cartão recolhido.
- Manter preço, ação de expansão, histórico, ferramentas e retomada já aprovados em DEC468/469. Sem novo controle visual local, cadastro ou alteração de dados da loja.
- Aplicar a todos os cabeçalhos operacionais que usam o componente compartilhado: Presencial/Balcão/Mesas, acompanhamento interno de Delivery, preparo, Caixa, Financeiro/Despacho, Estornos e Encomendas. Resumos públicos não são cartões operacionais de rascunho. Comandas sem horário factual não recebem horário inventado.

A decisão autoriza o destaque anteriormente apresentado apenas como proposta em DEC469; não substitui suas regras de retomada. Linha de base da tarefa capturada antes das alterações funcionais, incluindo fontes anteriores dos arquivos autorizados.
