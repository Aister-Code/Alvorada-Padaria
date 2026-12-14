# Elegíveis DEC544

- [x] Urgente: ação concreta, diferenças reais, solicitante e totais visíveis.
- [x] Selo de cadastro completo e menu Pedido / Cliente / Outras ações; Consumidor final sem selo.
- [x] Cadastro, complemento e vínculo explícito por ID com auditoria.
- [x] Débitos vencidos nas fichas compartilhadas de Delivery, Balcão, Mesas e Encomendas, recolhidas/expandidas e conforme acesso.
- [x] Recebimento por conta/parcela e item, sugestão das antigas, edição manual e Falta distribuir.
- [x] Parcial com acordo e agendamento na padaria ou cobrança externa, salvo atomicamente na Agenda.
- [x] Prazo por cliente: 15, 30 e 2 parcelas em 30/60 dias; gerente configura juros mensais e conta de receita, com prévia.
- [x] Vencimento pela entrega/encerramento real; condições concedidas preservadas e revisão explícita das alterações permitidas.
- [x] PDV: licitação, contrato informado, limite, entregas graduais e faturamento mensal sem presumir recebimento.
- [x] Histórico temporal, itens abatidos, acordos, prazos, faturamentos, Caixa e recibos.
- [x] Permissões, centavos, concorrência, idempotência, troco e divisão de contas.
- [x] Componentes nativos em mobile dia/360, noite/320/texto grande e desktop. Testes e evidências em 544-validacao.md.

As duas falhas antigas de finance.test.ts foram reproduzidas nas cópias anteriores à DEC544 e documentadas. Validação obrigatória: npm run guard:all, com log externo guard-final.log.
