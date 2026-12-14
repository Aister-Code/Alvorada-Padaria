# DEC-CATALOGO-476 — ficha recolhida em quatro linhas

Decisões utilizadas: DEC-CATALOGO-476, DEC-CATALOGO-475, DEC-CATALOGO-474, DEC-CATALOGO-473, DEC-CATALOGO-470, DEC-CATALOGO-471. Fonte humana, screenshot, proposta e aprovação em [DEC-CATALOGO-476-fonte.md](DEC-CATALOGO-476-fonte.md).

## Resultado

A ficha limpa recolhida do Balcão usa o mesmo cabeçalho canônico com menu de 44px no extremo superior direito, cliente em uma linha ajustável e número | horário na seguinte. O título recolhido passa de 18px para 16px e o metadado de 13px para 12px, ambos multiplicados pela escala configurada. O nome continua respeitando o piso de leitura existente e permite abrir o nome completo ao atingir esse limite. Não houve mudança em cadastros ou no componente canônico de nome.

OperationalOrderTime ganha a apresentação opcional apenas de horário, usada exclusivamente pela ficha recolhida do Balcão. O datetime e o título do time continuam com a data factual integral. Ao expandir, a data e o ano voltam conforme a regra existente; as outras apresentações conservam a data. Status e quantidade compartilham uma linha; pagamento factual continua no grupo, com quebra responsiva quando necessário.

Valor e expansor ocupam uma linha sem quebra. O cálculo de fonte reserva os 44px reais do botão e 8px de espaço; valores usuais até R$ 999,99 têm a mesma fonte por largura de cartão, e valores maiores continuam ajustáveis. O expansor usa Button outline canônico, fundo transparente, contorno semântico visível em dia/noite e a área de toque anterior. A altura mínima da grade recolhida passa de 230px para 176px, e o valor se alinha ao pé da ficha. A expandida conserva seu controle contextual, itens, total e ações anteriores.

Rascunhos continuam sem expansão, com retomada e borda âmbar, fora da contagem de abertos. Mesas, Recebidos e fichas públicas mantêm seus comportamentos. Nenhum endpoint, recebimento, conferência, impressão, retirada, contador ou histórico foi alterado.

## Validação

217 testes aprovados em seis suítes: OrderSummaryCard (59), OperationalSingleLineName (4), CounterOrderPayment (19), OrderActionsMenu (86), presencial/page (42) e CounterOrderReadyAction (7). Testes novos verificam grade/lista, horário sem data enquanto recolhido, data e ano ao expandir, datetime preservado, status/quantidade juntos e valor/expansor no mesmo grupo. TypeScript e ESLint aprovados. Os últimos ajustes de fonte monetária uniforme e espaçamento foram verificados visualmente após as verificações estáticas.

Conferência visual com componentes reais e Convex em memória, sem pedidos reais: quatro cartões em duas colunas, largura efetiva de 319px, documento sem transbordamento horizontal. No dia e na noite com escala ampliada, os quatro cartões mediram 176px; menu e expansor conservaram 44px. R$ 9,00, R$ 60,00 e R$ 120,00 usaram 14,0805px nessa largura, sem cortar o texto e na mesma linha do expansor. Os valores crescem conforme a largura disponível. A linha de status/quantidade coube também na escala ampliada. A expandida mostrou 27/10 · 10:50, os itens e o controle contextual anterior. O toque no nome longo abriu o nome integral. A lista noturna com pedido pronto/pago exibiu Pronto · 01 item e um único selo Pago.

Capturas 01–07 e medidas em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-compacta-476. A captura 01 é intermediária; 02 e 07 apresentam a fonte monetária uniforme final. A captura 07 e a página https://padaria.local:5202/.codex/qa/476-mobile.html foram deixadas abertas como resultado para conferência no desktop. A recarga da demonstração inicia novos dados em memória; parâmetros theme=night, scale=large e view=list permitem conferir as apresentações.

## Mobile e fechamento

A aplicação principal e o componente atualizado responderam HTTP 200 em https://padaria.local:5173/, com Cache-Control: no-cache. O destino do atalho instalado continua o mesmo; basta fechar e reabrir o aplicativo no celular na mesma rede. Não houve modificação de manifesto, service worker, segurança ou dados reais, nem controle remoto do celular.

Guard obrigatório: npm run guard:all; log em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-compacta-476/guard-all.log. Auditoria consolidada em [476-auditoria.json](476-auditoria.json). Linha de base capturada antes das alterações funcionais. Sem staging, commit ou push.
