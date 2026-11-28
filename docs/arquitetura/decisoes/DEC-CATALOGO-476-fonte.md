# DEC-CATALOGO-476 — ficha recolhida enxuta do Balcão

Fonte humana: pedido de ficha compacta sem data, menu de três pontos no extremo superior direito no tamanho atual, fontes de primeira/segunda linha menores, Aberto na linha da quantidade, expansor sem preenchimento e com contorno evidente na linha do valor. Screenshot local verificável: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-9565cde3-384a-46f9-bab5-3a58421f384c.jpg.

Proposta apresentada e aprovada: quatro linhas — (1) cliente e menu, (2) número | horário, (3) Aberto · 01 item, (4) valor e expansor. Fontes proporcionais respeitam leitura; nomes longos têm reticências e acesso ao nome completo. Mesmas alturas e alinhamentos entre cartões, inclusive R$ 120,00. Pago e a identificação âmbar de rascunhos continuam quando aplicáveis.

Aprovação humana: “implemente, ao final verei aqui no desk e mobile”.

## Escopo e referências canônicas

- Aplicar à ficha limpa recolhida do Balcão, tanto grade quanto lista. Menu superior direito mantém controle canônico de 44px e ações/permissões. Conversas existentes continuam acessíveis sem deslocar o menu da extrema direita.
- OperationalOrderHeading e OperationalSingleLineName continuam fontes únicas. Na ficha recolhida, título menor e metadados proporcionais; nome respeita o piso de leitura existente e acesso por toque. A linha do protocolo usa a divisória vertical existente. Exibir só HH:mm na recolhida; expandida e demais filas preservam data/ano factuais conforme DEC475. O elemento time conserva datetime e título com data integral.
- Na ficha recolhida, status e quantidade compartilham a mesma linha; o selo factual financeiro permanece no grupo, com quebra responsiva quando necessária para legibilidade. Não acrescentar campo, contador ou nova interpretação financeira.
- Valor e expansor usam uma linha sem quebra; reservar largura real do botão e ajustar o valor ao espaço disponível, como no mecanismo responsivo existente. O expansor usa Button outline canônico, superfície transparente, borda perceptível dia/noite e área de toque de 44px. Expandida conserva seu controle contextual.
- Remover o espaço artificial do mínimo anterior de 230px; normalizar quatro linhas e posicionar valor/expansor ao pé do cartão. Não alterar grade, itens, total, pagamento, conferência, retirada, backend, permissões ou histórico.
- Rascunhos preservam borda âmbar, Rascunho na caixa do preço e retomada sem expansor, conforme DEC470/471. Mesas, Recebidos e fichas públicas conservam suas apresentações.
- Atualizar prévia desktop/mobile e verificar https://padaria.local:5173/ usado pelo atalho instalado. Não mudar destino, manifesto, autenticação ou service workers. Capturas usam Convex em memória, sem gravação em pedidos reais.

Fontes locais: screenshot acima e aprovação nesta conversa; OrderSummaryCard.tsx, OperationalSingleLineName.tsx, OperationalActionsMenu.tsx, ui/buttonVariants.ts, OrderQueueLayout.tsx; DEC475, DEC474, DEC473, DEC470 e DEC471 e suas validações. Sem staging, commit ou push.
