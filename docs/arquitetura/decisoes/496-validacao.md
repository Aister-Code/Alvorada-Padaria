# DEC-CATALOGO-496 — Sequência das metades na nota compacta

Decisões usadas: DEC-CATALOGO-496, DEC-CATALOGO-492, DEC-CATALOGO-487 e DEC-CATALOGO-486. Instrução direta do usuário e screenshot estão em DEC-CATALOGO-496-fonte.md. Contrato e baseline capturados antes das alterações funcionais; 2908 arquivos protegidos. Sem staging, commit ou push Git.

## Comportamento entregue

OrderItemDetailText organiza somente notas cujos metadados correspondam exatamente à string original. Informações gerais vêm antes dos blocos estruturados de metade; 1ª metade e 2ª metade (ou Metade 1/2) começam em linha própria, em ordem numérica. Cada contexto aparece uma vez, seguido das retiradas/adicionais da respectiva metade. Contextos diferentes preservam as escolhas iguais em cada um. Sem fonte, cor, margem, ícone, controle ou divisória novos; mantém os rótulos enfatizados e o numeral junto de metade.

A string note e os dados noteParts não são alterados, reordenados nem persistidos pelo renderizador. Sem metades estruturadas, a apresentação anterior permanece. Notas livres e metadados divergentes continuam literais, sem interpretação por semelhança de texto. A apresentação no recibo e o payload da edição permanecem separados: clicar na linha envia o mesmo objeto e nota original.

O único ajuste de produção está no renderizador compartilhado. Ele alcança OperationalSaleReceipt no PDV/Carrinho, revisão de OrderChanges, recibo de Mesas e fichas compactas de OrderItemsPreview, além das versões históricas de NativeCancelledOrderItems. As filas operacionais reutilizam essas superfícies conforme seus dados/permissões atuais. OrderItemCard já apresenta seções por metade e não foi alterado. Nenhuma mudança de backend, schema, preço, quantidade, preparo, pagamento, contador, autorização ou cadastro.

## Validação

- 37 testes em cinco arquivos passaram, sem falhas: OrderItemDetailText, OperationalSaleReceipt, orderItemSectionPresentation, presencialSaleLine e NativeCancelledOrderItems. Incluem grupos gerais antes das metades, rótulos numéricos em linha própria, retiradas/adicionais no mesmo contexto, escolhas iguais em metades distintas, nota sem metades, fallback literal/desatualizado, ausência de mutação dos dados e edição recebendo o mesmo objeto/nota com quantidade/subtotal preservados.
- TypeScript do aplicativo e ESLint dos três TSX alterados passaram. Prettier dos arquivos afetados verificado. Executado npm run guard:all após esta documentação; resultado em guard-all.log.
- Componentes reais com dados em memória: pizza G Tradicional/Moda Alvorada, quantidade 2, subtotal R$ 120,00, nota Teste de sistema e retiradas cadastradas Cebola/Orégano em ambas as metades, resolvidas pela função real de catálogo. Nenhuma opção nova foi cadastrada. Mobile 360×720 em dia/normal e noite/ampliado verificados em capturas.
- Desktop 1280×720: os três blocos são display:block e têm o mesmo início horizontal; gerais em top 292–312, primeira metade em 312–332 e segunda em 332–352. Ambos os rótulos têm whitespace nowrap, sem overflow horizontal. Métricas e capturas na auditoria. O comportamento existente de rolagem e CTA permanece.
- Rede local HTTPS https://padaria.local:5173/?v=496 verificada por IP local com certificado validado, HTTP 200 e presença do marcador novo data-order-item-detail-block no módulo entregue. Nenhum deploy de backend ou mutação comercial real.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-sequencia-metades-496. Preview mobile: http://127.0.0.1:5214/.codex/qa/496-preview.html?frame=mobile&section=balcao&theme=day&scale=normal. Cada recarregamento cria uma sessão isolada em memória.
