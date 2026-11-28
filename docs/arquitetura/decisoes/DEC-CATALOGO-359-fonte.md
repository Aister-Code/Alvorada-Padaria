# DEC-CATALOGO-359 — Sete ajustes de pagamento aprovados

Status: approved_later. Fonte: aprovacao textual do usuario em 15/10/2026: “aprovado, implemente os sete ajustes em todos os elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Evidencia visual enviada: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-62105461-7049-444d-96c7-5c0dff2c68ae.jpg. A imagem mostra Dinheiro cortado, valor 10 sem casas, Restante (R$) quebrado e Na entrega repetido.

Proposta imediatamente anterior aprovada:
1. Cancelar secundario ao lado de Salvar pagamento, no fim do editor; descartar alteracoes e restaurar pagamento salvo. Usar uma forma hoje apenas elimina a divisao. Permitir reduzir a divisao pela lixeira das formas.
2. Mascara de reais com duas casas, teclado numerico, digitacao de 1000 vira 10,00; apagar e colar tambem; restante calculado automaticamente.
3. Retirar Distribua o total entre as formas de pagamento. Somente indicacao curta de inconsistencias, por exemplo R$ 5,00 acima do total.
4. Dinheiro inteiro na fonte maior. No mobile estreito seletor em linha completa, valor/lixeira abaixo; preservar fonte e leitura.
5. Retirar Na entrega repetido quando contexto ja aparece no resumo; preservar a associacao com entrega, balcao e mesa.
6. Valor (R$) e Restante (R$) sem quebra, alinhados e simbolo discretamente menor.
7. Aplicar nos componentes compartilhados elegiveis, cardapio/pedidos/caixa, dia/noite; preservar troco, permissoes, autorizacoes e regras financeiras.

Fontes locais verificadas: PaymentAllocationEditor.tsx linhas 18–119; CheckoutPaymentStep.tsx linhas 23–160; OrderPaymentDetails.tsx linhas 30–220; LegacyCashPayment.tsx linhas 43–63; PaymentControl.tsx campos de recebimento, troco e acerto. Sem alteracoes de backend, usuarios, PINs, grants, dados ou historico comercial. Nao navegar no preview nem testar com pedidos reais. Sem commit, staging, push ou HTTPS.

Complemento de validacao dentro dos sete pontos aprovados: incluir src/pages/catalog/checkout.test.tsx no contrato para reutilizar as fixtures de chat ja presentes em customerContext.test.tsx linhas 29–35 e atualizar somente as digitacoes monetarias 11/20 para 1100/2000 conforme a mascara aprovada. A suite antiga apresentou native_chat_provider_required antes de renderizar o pagamento. Com isolamento de chat, 21/22 casos passaram; o unico restante ainda digitava 20 como reais, incompatível com a nova entrada por centavos. Nao alterar assercoes, cadastro, numeros de endereco ou regra financeira. Evidencias qa359/integration.log e checkout.log. Contrato/linha de base da fase anterior e auditoria original arquivados na qa359 antes da ampliacao.
