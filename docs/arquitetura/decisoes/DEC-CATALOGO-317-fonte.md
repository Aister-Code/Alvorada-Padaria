# DEC-CATALOGO-317 — Confirmações centrais e valores acessíveis

Status: approved_later.

## Fonte e autorização

Na conversa local o usuário pediu “padronize a mesnagem de salvar dados ou
outros elegiveis no meio da tela” e ampliar “o valor e o nome da sacola”,
considerando clientes com dificuldade visual. Após a lista de propostas,
aprovou explicitamente: “implemetne”.

A proposta aprovada estabelece confirmações de sucesso no centro visível,
verde suave, ícone, texto de 16 px, duração aproximada de três segundos,
sem OK ou bloqueio, respeitando teclado e AA. São elegíveis Dados salvos
(identificação e checkout), Mensagem do cardápio copiada e Alvorada adicionada
ao aparelho. Erros permanecem junto à origem; mudanças de condições continuam
visíveis até revisão; Pedido enviado mantém conclusão e protocolo.

## Hierarquia autorizada

- Nome Sacola: 16 px negrito; valor: 20 px negrito branco pleno; quantidade
  mais legível e altura ajustável para duas linhas e AA, sem truncar valor.
- Total do pagamento, revisão e conclusão: 22 px.
- Subtotal, entrega, valor para troco e troco previsto: 16 px.
- Total do produto e pizza: 20 px.
- Preços dos cards de produto: 18 px.
- Total de Meus pedidos: 18 px negrito.
- Manter fonte, cores, seleção e controles canônicos. Os tamanhos acompanham
  o fator de texto existente, inclusive AA; não reduzir preços em breakpoints
  estreitos. Permitir encaixe sem ocultar dígitos.

## Escopo técnico e evidências locais

Usar um único componente de sucesso no cardápio, uma mensagem por vez, após
retorno confirmado, sem alterar o Toaster global do ERP. Reutilizar os tokens
e primitivas de CatalogChoicePrimitives e o dock de CatalogItemActions; manter
fallback de altura do dock nas telas internas que compartilham a primitiva.
Não alterar cálculos, impostos/taxas, persistência, backend, permissões ou envio.

Fontes verificáveis: page.tsx (handleVisitorContactSave, handleShareCatalog,
appinstalled, VisualBagSheet, catalogTextScaleStyle e sacola); CheckoutSaveFeedback;
CheckoutPaymentStep; CheckoutReviewSummary; OrderSummaryCard; ProductSheet;
PizzaBuilder (PizzaPriceFeedbackValue e FinalPriceSummary).

Validar confirmações e falhas em fixtures isoladas; teclado/viewport e troca
de mensagens; checkout e cadastro; build, lint e guard:all. Atualizar apenas
as expectativas de contrato afetadas pelos tamanhos e confirmação aprovados.

As referências Google/Apple consultadas na proposta contextualizam o feedback,
sem alegar que centralização seja regra universal dessas plataformas:
https://m2.material.io/design/components/snackbars.html
https://developer.apple.com/design/human-interface-guidelines/feedback
