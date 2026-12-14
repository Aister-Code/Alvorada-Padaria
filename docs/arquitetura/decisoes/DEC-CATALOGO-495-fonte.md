# DEC-CATALOGO-495 — Ações futuras, telefone no cabeçalho e chegada laranja

## Fonte e aprovação

Em 29/10/2026 o usuário anexou C:/Users/aiste/AppData/Local/Temp/codex-clipboard-6b42380d-2bc0-4ba3-a789-ad808e6a20dd.jpg e pediu que o CTA anunciasse a conclusão do preparo ao clicar, com levantamento dos elegíveis antes de implementar. Pediu também celular abaixo do nome na ficha expandida, clicável para conversa, e o duplo sinal de chegada em laranja por baixo contraste do oliva. Após receber a tabela abaixo e a proposta de contato/pulsos, respondeu explicitamente “implemente”.

## Tabela aprovada

- Fichas Balcão/PDV, Mesas, Encomendas, Atendimento/Delivery e recepção do cardápio: Preparo concluído → Concluir preparo.
- Conclusão parcial segundo posto/acesso: Meus itens prontos → Concluir meus itens.
- Produção e detalhes de cozinha presenciais/cardápio: Preparo concluído → Concluir preparo.
- Conferência inicial: Pedido conferido → Conferir pedido. Reconferência: Pedido reconferido → Conferir novamente. Confirmação do diálogo: Sim, conferido → Confirmar conferência.
- Liberação após conferência: Pronto para retirada → Liberar para retirada; Pronto para servir → Liberar para servir.
- Registro do serviço: Pedido servido → Confirmar que foi servido; Pedido retirado → Confirmar retirada.
- Entregador: Conferido → Confirmar conferência; Recebido → Confirmar recebimento; Cheguei à loja → Confirmar retorno à loja. O recebimento de correção com a mesma semântica receive usa Confirmar recebimento.
- Manter Confirmar pedido, Confirmar encomenda, Iniciar preparo, Iniciar separação, Concluir separação, Encaminhar à entrega, Sair para entrega e Confirmar entrega. Estados/fatos/histórico permanecem no resultado passado; mesma cor, ícone, proporções, autorização, fingerprint, idempotência e comandos dos botões.

## Contato e destaque aprovados

Telefone existente em uma linha discreta abaixo do nome apenas na ficha expandida, com ícone de conversa e número quando chat/native:conversation comprovar contexto/acesso; esse clique abre a conversa nativa do mesmo pedido. Sem criar ponte a partir do telefone, link externo ou envio de mensagem. Sem conversa disponível, mostrar somente o número; sem telefone, omitir a linha. Substituir a linha de telefone abaixo do CTA e evitar duplicar número/atalho no expandido. A miniatura conserva o comportamento atual. Aplicar no card canônico aos elegíveis com dados e permissões: Balcão, Mesas, Encomendas, Atendimento/Delivery, recepção do cardápio, Produção, Conferência e Caixa/Financeiro.

A indicação de chegada da busca da DEC494 passa a dois pulsos no laranja do sistema (PreparationActionButton: dia #f24724 e noite #ff754f), depois de a rolagem terminar. Intensidades breves e temporárias; movimento reduzido usa contorno estático temporário. A animação original das metades do PizzaBuilder e as cores de pagamento/etapas permanecem.

## Evidências locais e verificação

OrderPreparationControl.tsx projeta start/complete e partial do servidor, que restringe itens por posto. ProductionItemCard, PresencialWorkPanel e CatalogWorkPanel repetem o rótulo da ação de conclusão. OrderConferenceBoard.tsx distingue confirmar, liberar e servir; DispatchReceiptControl.tsx distingue check/receive. OperationalOrderFacts.tsx usa tel: no número atual. OperationalOrderContact.tsx reusa chat/native:conversation e useNativeChat().openChat por referência exata do pedido. OperationalOrderHeading e OrderSummaryCard são canônicos para posicionamento e escala. halfGuidance.ts contém a chegada e o pulso legado das metades.

Testar comandos e escopos preservados, conclusão parcial, fatos após sucesso, transferência do número entre cabeçalho/miniatura, chat nativo autorizado sem envio, ausência de telefone/conversa, temas e leitura ampliada, dois pulsos laranja e movimento reduzido. Verificar mobile/desk em sessão isolada em memória; tipos, lint/formato afetados e npm run guard:all. Sem mutações comerciais reais, schema, índices, staging, commit ou push.
