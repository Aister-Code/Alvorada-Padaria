# DEC-CATALOGO-475 — cabeçalho compacto do Balcão

Decisões usadas: DEC-CATALOGO-475, DEC-CATALOGO-474, DEC-CATALOGO-473, DEC-CATALOGO-472 e DEC-CATALOGO-470. Aprovação e limites em [DEC-CATALOGO-475-fonte.md](DEC-CATALOGO-475-fonte.md).

## Implementação

O cabeçalho canônico da ficha limpa do Balcão mostra cliente em uma linha, identificação factual na seguinte com divisória vertical e status operacional junto do selo financeiro. A impressão elegível sai do cabeçalho e usa o menu único existente, com o mesmo ProductionPrintControl e suas permissões. Históricos elegíveis conservam impressão sem liberar edição. Menus aninhados da edição não repetem a impressora. Mesas mantêm seu comportamento.

OperationalSingleLineName mede a largura real e ajusta a fonte entre o título e o piso de leitura configurados. Se ainda não couber, usa reticências e o diálogo canônico Nome completo por toque/teclado. Não há alteração cadastral ou limite de caracteres. Miniaturas muito estreitas conservam a legibilidade e o comportamento responsivo existente; fichas abertas mantêm nome e identificação em suas respectivas linhas. Datas antigas continuam factuais, sem suprimir a data ou o ano quando aplicáveis.

OperationalFinancialBadge compartilha a apresentação dos indicadores existentes: Pago com check e verde; saldo, problema e devolução em âmbar. O indicador é montado uma única vez no grupo do status. Critérios de recebimento, saldo, coerência de consultas, problemas e históricos legados permanecem inalterados. Não se infere quitação de valor zero nem da forma escolhida. Consumo no local sai apenas da linha principal da ficha limpa; os dados e os demais contextos permanecem disponíveis. Itens, total, Histórico, ação principal, conferência, entrega e contadores conservam as regras anteriores.

## Validação

214 testes aprovados em seis suítes: OrderActionsMenu (86), presencial/page (42), OrderSummaryCard (56), CounterOrderPayment (19), CounterOrderReadyAction (7) e OperationalSingleLineName (4). TypeScript e ESLint aprovados. Cobertura inclui nomes e redimensionamento, consulta ao nome completo, pagamento parcial/completo, estado factual entregue, impressão contextual, leitura histórica, rascunhos e fluxos existentes.

Conferência com componentes reais e Convex em memória, sem pedidos reais: mobile de 319px sem transbordamento horizontal no dia, noite, escala ampliada e saldo parcial. Nome longo manteve o piso configurado de 15,12px na escala ampliada da superfície e abriu o nome integral por toque. Número e horário com data do dia anterior ficaram em uma linha; Entregue e Pago ficaram juntos. Noite usa selo verde adaptado ao tema; saldo de R$ 40,00 usa âmbar e quebra responsiva para preservar a leitura. O menu exibiu uma única impressão. Na retirada de teste, Prontos 1→0 e Entregues 0→1, preservando Pago.

Capturas 01–07, JSONs de layout e testes em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cabecalho-475. Prévia isolada: https://padaria.local:5202/.codex/qa/475-mobile.html. A recarga cria dados de teste novos; o cenário conference-released permite confirmar a retirada pelo fluxo nativo.

## Atalho mobile e fechamento

A aplicação principal e seus módulos novos responderam HTTP 200 em https://padaria.local:5173/. O manifesto continua com start_url=/ e o worker operacional não armazena telas em cache. O servidor principal atende em 0.0.0.0:5173; o nome padaria.local segue anunciado na rede Wi-Fi atual, IP 10.1.1.241. O destino do atalho instalado foi preservado. Sem controle remoto do celular: a atualização pode ser carregada fechando e reabrindo o aplicativo na mesma rede. Não foi necessário reinstalar ou direcionar o atalho para a demonstração.

Guard obrigatório: npm run guard:all, saída em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cabecalho-475/guard-all.log. Auditoria consolidada em [475-auditoria.json](475-auditoria.json). Linha de base capturada antes das mudanças funcionais; nenhuma alteração de staging, commit ou push.
