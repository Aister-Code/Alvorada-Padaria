# DEC-CATALOGO-265 — destaque de Balcão e mesas no resumo

Status: approved_later. Fonte: pedido expresso na conversa local de 06/10/2026 após DEC-CATALOGO-264.

Pedido literal do usuário:

> balcao e mesas precisa de um icone e cor mais destacada, com mesma hierarquia de presencial e cardapio

## Escopo autorizado e fontes verificáveis

1. Refinar somente o cabeçalho de Balcão e mesas em ManagerSummary, hoje um subtítulo menor e neutro dentro de Presencial. Referência anterior: TEMP/alvorada-264-mobile-inicio.jpg e DEC-CATALOGO-264-fonte.md, execução item 4. O pedido atual substitui essa apresentação de apoio por um título com a mesma hierarquia de Cardápio e Presencial.
2. Reutilizar catalogSectionTitleClassName de src/pages/catalog/_components/CatalogChoicePrimitives.tsx para tamanho, peso e altura de linha. Reutilizar UtensilsCrossed, já adotado para Mesas em src/pages/dashboard/_lib/modules.ts, na mesma dimensão de 20px dos títulos vizinhos. Reutilizar o tom forte #685c20 e sua versão escura #f3c4a2, presentes em src/pages/dashboard/_components/InterfaceScalePopover.tsx, para diferenciar visualmente a indicação.
3. Manter Balcão e mesas no cabeçalho do bloco Presencial, com espaço e quebra natural no celular. Preservar as duas origens operacionais, todos os sete contadores, seus valores, cores por estado, callbacks, permissões e dados. Não criar terceira origem ou nova regra comercial.

Contrato de seis caminhos permitidos e snapshot anterior em TEMP/alvorada-265-before. Capturar baseline antes da edição funcional. Sem alteração de backend, configuração, cadastro, pedido ou pagamento; sem staging, commit, push ou publicação. Executar guard:all e conferir o resultado no celular.

## Execução — 06/10/2026

1. Contrato preparado e baseline de 715 entradas capturada antes da edição funcional, preservando a árvore previamente suja e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4. Decisões utilizadas: DEC-CATALOGO-265/264/263.
2. Balcão e mesas passou de subtítulo a título de nível 2, com token canônico catalogSectionTitleClassName, ícone UtensilsCrossed de 20px e cor #685c20 / dark #f3c4a2. O cabeçalho compartilhado permite quebra natural quando faltar espaço. Os dois títulos continuam dentro da seção Presencial; todos os contadores, valores e destinos permanecem originais.
3. QA real em 319 × 694: Cardápio, Presencial e Balcão e mesas têm 14px, peso 800 e ícones de 20px. Presencial e Balcão e mesas alinham na mesma linha, com aproximadamente 23px entre suas áreas, sem sobreposição ou rolagem horizontal (clientWidth e scrollWidth = 319). Contadores reais e demais elementos preservados. Print: C:/Users/aiste/AppData/Local/Temp/alvorada-265-mobile-inicio.jpg.
4. Validação: três testes existentes de ManagerSummary aprovados (origens, sete destinos, carregamento, zeros, limite e restrição por unidade); npm run lint e npm run build aprovados. Nenhum novo teste que apenas replique classes visuais. npm run guard:all aprovado; sem arquivo protegido modificado ou staging. Build conserva os avisos anteriores de dependência e tamanho de bundle. Backend e configurações permanecem protegidos; nenhuma operação comercial executada para QA.
5. Checkpoint 1.4 atualizado; a sequência operacional posterior permanece a mesma. Sem commit, push ou publicação.
