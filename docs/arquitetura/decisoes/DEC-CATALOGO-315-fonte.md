# DEC-CATALOGO-315 — Confirmação de dados e etapa Pagamento

Status: approved_later.

## Fonte e aprovação verificável

Na conversa local, o usuário relatou que “Dados salvos!” aparece muito na
base da tela e em marrom, e pediu confirmação central verde seguida de
guia visual para continuar. A proposta foi: confirmação verde suave com
ícone no centro da área visível do painel por cerca de dois segundos;
orientação contextual junto ao botão existente; laranja institucional no
CTA com contorno suave e uma única pulsação; destaque somente após sucesso
confirmado e requisitos completos, respeitando teclado e movimento reduzido.

O usuário aprovou: “pode implementar o que vc sugeriru acima”, e acrescentou:
“na tela de pagamenteo o titulo deve ser pagamento, nao fechar pedido,
talvez no cta do botao poderia ter fechar pedido ou outro cta mais intuitivo”.
A expressão alternativa escolhida no escopo autorizado é “Revisar pedido”,
porque esse botão leva à revisão; a ação efetiva de envio é “Enviar pedido”.

## Escopo aprovado

- Substituir apenas o toast de sucesso do salvamento no checkout por
  confirmação verde central no próprio painel. “Dados salvos!” é emitido
  somente após resposta confirmada de customerContext.save.
- A confirmação é temporária, sem nova ação ou bloqueio. Após desaparecer,
  mostrar guia próximo ao CTA quando a etapa estiver completa e disponível.
- Dados: “Continue para escolher o pagamento”. Pagamento: “Toque em Revisar
  pedido para continuar”. O destaque usa o botão existente e não avança nem
  envia automaticamente. Invalidar guia ao editar dados ou iniciar gravação.
- Cabeçalho principal de pagamento: “Pagamento”, sem repetir o título na
  seção interna. CTA dessa etapa: “Revisar pedido”. Revisão mantém “Enviar
  pedido”; envio real confirmado mantém “Pedido enviado”.
- Reutilizar tokens e componentes canônicos de texto, a seleção existente
  e Motion já adotado. Respeitar movimento reduzido e geometria mobile do
  painel existente, inclusive teclado. Criar componente comum de feedback
  do checkout para centralizar essa nova linguagem aprovada.
- Preservar as validações, cotações, persistência, falhas, recuperação e
  idempotência. Não alterar backend, permissões ou toasts globais.

## Fontes locais de implementação e verificação

`src/pages/catalog/page.tsx`: VisualBagSheet, persistCustomerDraft,
advanceCheckout, checkoutActionLabel e dock existente.
`CheckoutPaymentStep.tsx`: o título interno Pagamento e opções canônicas.
`checkout.test.tsx` e `customerContext.test.tsx`: integração de salvamento,
falha/conflito, escolha de pagamento, revisão e envio isolado em testes.
Os testes e a inspeção visual devem usar ambiente isolado ou componentes
sem envio de pedidos comerciais ou preenchimento de dados pessoais reais.
