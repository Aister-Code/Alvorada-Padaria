# DEC-CATALOGO-544 — Clientes, recebiveis e venda a prazo

Status: aprovado pelo usuario nesta conversa, 03/11/2026.

## Fontes

Propostas integrais preservadas em 544-urgente-proposta.html e 544-recebimento-proposta.html. Aprovacao textual: "implemente na integra". As simulacoes sao exemplos visuais; nao constituem dados financeiros reais.

Respostas posteriores: "Prazo padrão por cliente, a configurar"; inicio "Na entrega ou no encerramento do consumo". Novo pedido: "insira no pdv a opcao de venda a prazo por licitacao", com entregas graduais e recebimento mensal parcial do contrato ganho. Complemento: "pode deixar o prazo padrao 15, 30 e dividido em 2x (configuravel pelo gerente com ou sem juros)". Nao foi informado percentual de juros nem dados de contrato. Nao inventar taxa, datas de parcelas, contratos ou atrasos.

## Regras aprovadas

Complemento confirmado pelo usuário nesta conversa: padrão de 2 parcelas com vencimentos em **30 e 60 dias** após a entrega/encerramento; juros como **taxa mensal calculada pelo prazo**. Gerente configura condições com ou sem juros. As opções iniciam sem cobrança de juros. Quando habilitados, o cálculo e os valores por parcela devem ser apresentados ao gerente/operador antes da aplicação. Condições de licitação continuam próprias do contrato.

1. Urgente: acao concreta e diferencas reais sempre visiveis, solicitante e total anterior/proposto. Autorizacao e comunicacao ao setor sao fatos independentes. Preservar motivos e permissoes.
2. Selo de cadastro completo no icone do cliente conforme catalogo, nunca no Consumidor final. Menu agrupado Pedido / Cliente / Outras acoes, preservando todas as funcoes e acessos.
3. Cadastro condicional no menu. Vinculo financeiro por ID real do cliente, sem adivinhar identidade por nome/celular. Debito vencido separado do saldo deste pedido, recolhido e expandido.
4. Receber por contas ou itens na mesma tela: valor inicialmente vazio, sugestao mais antigas primeiro, sobrescrita manual preservada, Usar restante e Falta distribuir. Validar centavos inteiros, limites, autorizacao, concorrencia e idempotencia. Nao registrar ate distribuir exatamente.
5. Parcial: motivo/acordo requerido e opcao de agendamento do restante na padaria ou coleta, com data/hora/responsavel/endereco. Agenda nao confirma recebimento nem altera vencimento original. Historico mais recente primeiro e comprovacao factual de alocacoes.
6. Prazo por cliente, gerente configura 15 dias, 30 dias e 2 parcelas com ou sem juros. Venda guarda as condicoes concedidas. Vencimento apenas a partir da entrega ou encerramento real, sem classificar abertos como vencidos ou inventar prazo de legados.
7. PDV: licitacao vinculada a contrato real informado; entregas graduais, apuracao mensal parcial do contrato, faturado/recebido/pendente separados; condicoes contratuais proprias sem antecipar recebimento ou presumir regras legais/fiscais.
8. Reutilizar SelectionSquare, controles de pagamento/maquineta, cadastro e Agenda canonicos. Preservar Caixa, conciliacao, taxas, troco, historico, recibos e etapa operacional. Nao alterar catalogo publico, demais dados, staging ou Git.

Controles DEC543 preservados antes da captura. Implementacao em arquivos explicitamente permitidos. Testes com dados isolados; nenhuma cobranca, pagamento, cadastro financeiro ou notificacao real usado como teste.
