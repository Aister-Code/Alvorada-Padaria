# DEC-CATALOGO-487 — validação

Decisões usadas: DEC-CATALOGO-487, DEC-CATALOGO-486 e DEC-CATALOGO-348.

## Apresentação

OrderItemDetailLabel centraliza a ênfase: font-semibold e text-accent, reutilizando o oliva já definido em src/index.css. Não introduz tamanho, altura de linha, espaçamento, fundo, ícone ou linha adicional. Os valores conservam a apresentação anterior. Os subtítulos das metades/grupos continuam com a hierarquia existente.

O componente é usado nos rótulos estruturados de Retiradas, Adicionais, Observação, Borda e Tamanho/Opção, quando presentes: OrderItemCard, observação da ficha presencial, revisão do PDV e detalhes expandidos do carrinho público. Os consumidores compartilhados de Mesas, Delivery, Encomendas, Financeiro e Preparo/Separação herdam o mesmo padrão. Campos de edição e títulos das etapas permanecem iguais.

Nos recibos compactos, OrderItemDetailText recebe metadados de apresentação derivados das partes que já compunham a nota. presencialSaleLine, revisão em OrderChanges e comanda em TablesPanel conservam a mesma string note, separadores, deduplicação literal e conteúdo enviados à edição. Não se interpreta texto livre por regex nem se infere rótulo de dados antigos opacos. Se os metadados não corresponderem à string atual, a nota atual é exibida integralmente. Os valores são renderizados como texto pelo React, sem HTML vindo dos dados.

Permanecem intactos ativos/histórico, personalizações de cada metade, quantidades, autores, autorização, preços, total, pagamento, confirmação, preparo, etapas, contadores e rolagem. Nenhum backend, schema, dado real, ambiente, manifesto, worker ou configuração de rede foi alterado.

## Conferência visual

Prévia isolada 487 reutiliza os componentes reais e o transporte/funções em memória da prévia 484. Não altera pedidos reais. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-rotulos-487.

- Mobile dia, 360 × 760: Misto Quente personalizado com Sem presunto e Sem orégano e observação Preparar ao ponto e embalar separado. Retiradas aparece em rgb(104,92,32), peso 600, 14px; o conteúdo permanece no tom secundário, também 14px. mobile-dia.png e mobile-dia.ax.txt. Total R$129,00, Abertos quatro e Em preparo zero preservados; CTA visível.
- Desktop noite, 1280 × 720, preferência de leitura ampliada: a mesma personalização aparece com rótulo rgb(184,201,164), peso 600, 14px, sobre a superfície rgb(34,41,37), com conteúdo secundário rgb(173,183,175). noite-detalhe.png é captura direta da região do item, sem edição da imagem. visual-styles.json contém as medidas dos dois temas.
- O preview desktop dia também foi atualizado com a ficha expandida e Sem orégano. As alterações realizadas para a conferência existem somente nas sessões em memória.

## Testes

175 testes aprovados nas onze suítes dos componentes e edições afetadas: OrderItemDetailText (4), orderItemSectionPresentation (10), OperationalSaleReceipt (7), presencialSaleLine (3), OrderItemCard (13), OrderItemsPreview (27), NativeCancelledOrderItems (9), OrderChanges (59), OrderChangeReview (8), TablesPanel (33) e OrderReviewEditor (2). Incluem preservação literal da nota recebida pela edição, escape de texto, metadados desatualizados, metades com escolhas iguais, títulos únicos, campos monetários, autorizações e histórico. Sem aumentar timeouts.

A suíte ampla page.contract.test.tsx acrescentou 64 aprovações e revelou cinco falhas em expectativas literais antigas sobre botões de fechar/voltar e o rodapé do ProductSheet. Os três arquivos envolvidos — HeaderSurfaceCloseButton.tsx, HeaderSurfaceBackButton.tsx e ProductSheet.tsx — são protegidos e estão byte a byte iguais à linha de base anterior à tarefa. preexisting-contract-failures.json registra os nomes dos casos e os hashes anteriores/atuais. Não foram alterados para acomodar esses testes. Resultado completo: 239 aprovados e cinco falhas preexistentes em 244 casos, conforme tests.json/tests.log.

TypeScript completo, ESLint e Prettier dos arquivos permitidos e npm run guard:all aprovados. static-checks.json e guard-all.log registram os resultados. O guard confirmou decisões ativas/fontes, linha de base, escopo, arquivos protegidos preservados, staging vazio, fonte do catálogo e primitivos canônicos.

## Rede local e encerramento

https://padaria.local:5173/?v=487 entrega o aplicativo e os cinco módulos conferidos com HTTP 200, conteúdo atual e validação TLS ativa pela interface local 192.168.1.165. mobile-health.json registra a conferência. O mesmo atalho base permanece; reabrir o aplicativo móvel carrega a apresentação atual. Não houve teste físico no celular.

Contrato e linha de base capturados antes das alterações funcionais. Estado anterior preservado em pre-task.json, baseline.json e before/. Sem staging, commit ou push.
