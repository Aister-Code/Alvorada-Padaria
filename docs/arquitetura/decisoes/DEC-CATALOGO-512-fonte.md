# DEC-CATALOGO-512 — Parcial em caixa alinhada

Fonte humana verificável: o usuário propôs remover a divisória horizontal e colocar uma caixa ao redor de Parcial, com cor distinta das demais tags, apontando desalinhamento de Parcial e valor. Após a proposta visual, aprovou: “implemente em todos os elegiveis, liste os elegiveis antes de iniciar”. A lista foi apresentada antes de qualquer edição de implementação.

Fonte visual aprovada: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/parcial-caixa-alinhada.html. Conferência do protótipo: parcial-caixa-checks.json; screenshot de 320 px: parcial-caixa-day-320.png, na mesma pasta. Referência do usuário: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-a8835d8c-9dfa-47c4-89e5-2339a38d0da4.jpg.

1. Aplicar pelo resumo financeiro canônico das fichas: caixa discreta azul-petróleo (dia: fundo #edf8fc, contorno #b6d9e6, texto #155268; noite: fundo #17353f, contorno #3b6979, texto #bae6f3). Check simples, Parcial e valor recebido acumulado juntos, com a mesma tipografia e alinhamento vertical.
2. Nas fichas com Parcial, a caixa substitui somente a divisória horizontal financeira. Manter divisória vertical entre itens e total, bordas dos itens e linha do Histórico. Fichas sem Parcial conservam sua apresentação e seus separadores atuais.
3. Preservar tamanho e proporções da ficha, fontes proporcionais à configuração da tela, total, saldo maior, chevron e ações. Resumo retraído e expandido usam o mesmo componente, com destaque maior para o saldo existente. Sem nova tag de saldo, duplicação de valores, contagem ou informações no cabeçalho expandido.
4. Pago permanece exclusivo da quitação com cor existente; Rascunho, etapas, alertas e demais tags mantêm seus padrões. Exibir Parcial apenas quando já é factual, coerente e autorizado. Não ampliar exposição de valores em perfis ou telas.
5. Fontes técnicas: src/pages/operations/OrderCardFinancialSummary.tsx, src/pages/catalog/_components/OrderSummaryCard.tsx, useOrderFinancialSummary, CounterOrderPayment, OperationalAccountPayment, OrderPaymentDetails e usos enumerados em 512-elegiveis.md. Nenhuma alteração backend, financeira, de histórico, permissão, etapa ou contador.
6. Contrato e baseline completos antes das edições; apenas dois arquivos de implementação e seus dois testes autorizados. Validar os componentes e jornadas existentes, mobile/desk, dia/noite e largura 320 px; npm run guard:all no fechamento. Atualização da interface no endereço de rede local já usado; sem transações reais de teste nem operações Git de escrita.

Esta decisão atualiza apenas a apresentação de Parcial e sua divisória em DEC-CATALOGO-508/509/511. Mantém todas as regras financeiras e comportamentos vigentes dessas decisões.
