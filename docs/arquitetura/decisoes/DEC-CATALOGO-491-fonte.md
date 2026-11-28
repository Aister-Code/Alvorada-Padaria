# DEC-CATALOGO-491 — Cores das etiquetas de etapa na pesquisa

## Fonte e aprovação

Em 29/10/2026 o usuário perguntou: “as tags poderiam ter cores distintas, pra facilitar. o q acha?”. A proposta aprovada foi diferenciar as tags de etapa com fundos suaves e texto forte: Abertos / Recebidos / A confirmar em azul suave; Agendadas em índigo; Em preparo em terracota; Prontos em verde-petróleo; A caminho / Em entrega em violeta; Entregues / Servidos em oliva; Concluídos / Histórico em cinza; Cancelados em vermelho suave. Pago mantém o verde existente; saldo pendente e Rascunho mantêm o âmbar existente. Mesma etapa tem a mesma cor entre módulos, contraste em dia/noite e medidas atuais preservadas. Aprovação explícita seguinte: “implemente”. Este registro documenta essa aprovação e autoriza contrato e verificação da mudança.

## Evidências locais e alcance

- DEC-CATALOGO-490-fonte.md define etiquetas temporárias apenas nos resultados de pesquisa; abertura na fila real remove a etiqueta. Preservar busca aproximada, permissões, etapas e retorno ao contexto inicial.
- src/pages/operations/OrderSearchResults.tsx renderiza todas essas etiquetas pelo OperationalQueueBadge compartilhado, usando row.stageLabel e row.target.stage de convex/operations/orderSearchContracts.ts. O alvo assigned corresponde a Prontos para o entregador; finalized corresponde a Concluídos. Rascunho e Cancelado podem ter destino history/assigned: prevalece seu estado factual explícito.
- src/pages/dashboard/_components/OperationalQueueBadge.tsx e operationalQueuePresentation.ts são os primitivos de tipografia, espaçamento e formato existentes. Acrescentar uma opção semântica ao componente; consumidores sem etapa informada conservam o estilo original do cabeçalho.
- src/pages/operations/OperationalFinancialBadge.tsx e src/pages/catalog/_components/OrderSummaryCard.tsx são fontes dos indicadores Pago/saldo e Rascunho, protegidos nesta tarefa. Não alterar dimensões, layout, ícones, navegação, regras financeiras ou dados.
- DeliveryActionButton.tsx e PreparationActionButton.tsx fornecem famílias de cores já adotadas (azul, terracota, verde-petróleo, violeta e oliva). Implementar tons suaves coerentes com a proposta e medir contraste do texto em ambos os temas.

## Validação exigida

Testes focados do componente e resultados de busca; aliases de etapas; Cancelado e Rascunho; cabeçalhos existentes sem alteração; contraste mínimo 4,5:1 para texto; tipos, lint/formato dos arquivos alterados; guard:all; screenshots mobile/desk dia/noite usando a base isolada 490 em memória. Atualizar a apresentação do frontend no preview local e verificar o atalho HTTPS da rede com certificado validado. Sem alterações de backend, pedidos reais, schema, rede, staging, commit ou push.
