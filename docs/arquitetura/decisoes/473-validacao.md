# DEC-CATALOGO-473 — pagamento pelo menu do Balcão

Decisões usadas: DEC-CATALOGO-473, DEC-CATALOGO-472, DEC-CATALOGO-412, DEC-CATALOGO-340, DEC-CATALOGO-471. Fonte humana e limites em [DEC-CATALOGO-473-fonte.md](DEC-CATALOGO-473-fonte.md); referência visual aprovada em [473-proposta-aprovada.html](473-proposta-aprovada.html).

## Implementação

A ficha compartilhada do Balcão conserva itens imediatos, total, ação operacional principal, contato, impressão e Histórico. O bloco permanente de pagamento, seu lápis e expansor saem da ficha. Há um único acesso Pagamento no menu; a tela usa OperationalCatalogLayer, CatalogPanelHeader, OrderPaymentPreference e PaymentControl existentes. O modo incorporado do controle financeiro remove somente moldura e título duplicado. Outros módulos, Mesas e retomada dos rascunhos conservam sua apresentação e fluxo.

O menu abre a mesma origem de pedido sem gravar, preserva retorno e impede saída durante gravação. Preferência e recebimento continuam separados. canEdit, canReceive, função do operador, unidade e estado vêm das consultas reais; não há antecipação do recebimento nem nova etapa obrigatória. Ajustes ativos autorizados mantêm o controle financeiro nativo; históricos pagos/cancelados são consulta. Handlers de preparo, conferência, retirada e fechamento permanecem intactos.

Pago exige recebimento factual e saldo zerado coerente entre as consultas; forma escolhida, fechamento isolado ou total zero não bastam. Saldo pendente informa o valor relevante. Problemas e devoluções prevalecem sobre Pago. Cancelamentos legados sem fonte de ajuste são consultados sem requisitar finance.detail indisponível, sem inventar dívida ou devolução. O contexto histórico Pago não é repetido na ficha.

## Validação

209 testes aprovados em cinco suítes, consolidados pelas últimas execuções completas por suíte: CounterOrderPayment.test.tsx (19), OrderActionsMenu.test.tsx (85), OrderPaymentDetails.test.tsx (11), page.test.tsx (39), OrderSummaryCard.test.tsx (55). TypeScript e ESLint aprovados. Os relatórios anteriores registram falhas de inicialização sob pressão de memória e expectativas da apresentação substituída; não são usados como aprovação. Os testes finais conferem estados financeiros factuais, papéis, consulta histórica, bloqueio em voo, ausência de quitação inferida e manutenção de recebimento autorizado em ajustes ativos.

Verificação nativa no navegador: dia em 320px e 390px; noite em 390px. Documento, ficha e camada financeira não apresentaram corte horizontal nas medições registradas em 473-auditoria.json. A preferência salva não marcou Pago. Na sessão Convex em memória, um recebimento parcial de R$ 20,00 deixou R$ 40,00 pendentes; confirmar os R$ 40,00 restantes exibiu Pago na ficha, mantendo Pronto e seu contador. Nenhum pedido real foi alterado.

Comando obrigatório de fechamento: npm run guard:all. A saída integral fica em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-pagamento-473/guard-all.log. Relatórios de testes, linha de base e capturas mobile estão nesse mesmo diretório externo. A aplicação principal respondeu HTTP 200 com os novos componentes em https://padaria.local:5173/.

Prévia isolada com componentes reais: https://padaria.local:5200/.codex/qa/473-mobile.html e modo noite com ?case=partial&theme=night. Cada recarga inicia dados de teste em memória. Os servidores de demonstrações anteriores foram encerrados para liberar memória, mantendo a aplicação principal e a prévia 473. Sem alteração de backend, schema, preços, dados reais, staging, commit ou push.
