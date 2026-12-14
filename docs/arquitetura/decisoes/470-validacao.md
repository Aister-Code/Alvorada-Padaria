# DEC-CATALOGO-470 — cartões compactos

Decisões usadas: DEC-CATALOGO-470, DEC-CATALOGO-468 e DEC-CATALOGO-469. [Aprovação humana e fonte visual](DEC-CATALOGO-470-fonte.md).

## Resultado

OperationalOrderHeading agrupa protocolo e horário factual na mesma linha com divisória vertical estrutural. Nome completo, prefixo de Mesas, área e datas de dias anteriores permanecem disponíveis. Sem protocolo ou sem horário válido não há divisória órfã. Em espaço insuficiente, a informação temporal inteira pode passar à próxima linha, preservando a leitura.

O componente é compartilhado por Presencial/Balcão/Mesas, acompanhamento interno de Delivery, preparo de pedidos presenciais e do catálogo, Caixa, Financeiro, Despacho, Estornos e Encomendas. Comandas sem horário factual não recebem horário inventado; resumos públicos mantêm seu contrato.

OrderSummaryCard recebe a classificação existente order.draft de Presencial. Somente esse estado aplica borda âmbar e Rascunho na linha de quantidade do resumo do preço, com fundo âmbar suave e preço preservado. O antigo rótulo inferior foi retirado da visão recolhida. Valor zero não determina rascunho: um item gratuito conserva quantidade e aparência normal. Detalhes, histórico e retomada permanecem canônicos, sem alterações de dados, status, permissões ou contadores.

## Validação

- 90 testes passaram: OrderSummaryCard, página Presencial e FilaPedidoCard do Caixa. Incluem 16 novos cenários para grade/lista, apresentações comum/Recebidos/Mesas, dia/noite, rascunho factual, item gratuito e ausência de número/horário.
- TypeScript da aplicação e ESLint dos quatro arquivos de produção/teste passaram.
- Mais 20 cenários de Mesas e DEC470 passaram na rechecagem após permitir quebra de metadados longos. ESLint da nova prévia e guard:all passaram; escopo, fontes, arquivos protegidos e staging vazio conferidos.
- Conferência em componentes reais no mobile: cabeçalho alinhado, borda âmbar e rótulo na caixa do preço em 320 e 360 px; contraponto de três pedidos com itens sem aparência de rascunho; expansão preservada. Em 320 px e escala G nativa 1.08, horário com fonte 14.04 px e protocolo permaneceram no mesmo eixo vertical, sem estouro horizontal.
- Prévia reutiliza o transporte isolado DEC469 com funções reais em convex-test em memória. O provedor nativo de aparência controla a escala Normal/G em todos os níveis de leitura. Nenhuma gravação de atendimento real.

Prévia: https://padaria.local:5197/.codex/qa/470-mobile.html. Relatórios e capturas em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cartoes-470`.

Linha de base: 2109 entradas, HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4. O acréscimo do entrypoint 470-mobile.tsx ao escopo foi precedido de conferência da linha de base e ausência do arquivo; entradas originais mantidas. Arquivos anteriores de QA e funções de backend preservados. Sem staging, commit ou push.

[Auditoria](470-auditoria.json).
