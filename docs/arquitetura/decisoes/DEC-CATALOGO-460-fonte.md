# DEC-CATALOGO-460 — mensagens no padrão do PDV

## Fonte humana

Conversa em 26/10/2026, depois da DEC459. Pedido do usuário:

> o local e design da mensagem de item adicionado que esta configurada no pedido do pdv é otima, gostaria que todas as mensagens de comunicacao que fossem elegiveis tivesse essa padrao. liste quais seriam

Após o levantamento dos grupos abaixo, o usuário aprovou:

> excelente, implemente

## Escopo aprovado

- Retornos de ações no PDV; mesas/comandas; clientes; produtos/preços; produção; conferência/correções; delivery/entregadores; caixa/financeiro; encomendas; Central Administrativa; pendências gerenciais; agenda; gestão/acesso; configurações do cardápio; compartilhamento/canal manual e catálogo público.
- Reutilizar o aviso canônico `CheckoutSaveFeedback` e seu provider, incluindo posição no centro da área visível, teclado, escala, acessibilidade e temas. Uma apresentação por resultado, sem confirmar rascunho como gravação e sem alterar o momento ou a condição de sucesso.
- Sucesso verde por três segundos; informação pontual âmbar; salvamento neutro até terminar; falha vermelha com fechamento. Conservar textos existentes, chamadas, permissões, bloqueios, resultados do servidor, identidade e histórico.
- Manter apresentação própria para Urgente/Pendente, autorizações, notificações automáticas de chegada/capacidade, mensagens recebidas, estados Enviado/Lido, validações junto aos campos, estados permanentes e mensagens com ações/decisões. Não modificar preferências ou permissões de notificação.
- Não executar mutações comerciais, envio de mensagens, operação financeira ou alteração de PIN durante a validação. QA isolada com confirmações fictícias. Sem backend, staging, commit ou push.

## Fontes locais do levantamento aprovado

- `src/pages/catalog/_components/OperationalSaleEntry.tsx`: publica “Item adicionado.” depois de `onInclude` concluir.
- `src/pages/catalog/_components/CheckoutSaveFeedback.tsx`: fonte única do desenho e tempo de sucesso; DEC347, DEC352 e DEC370.
- `src/components/providers/catalogOperationFeedback.tsx`: host compartilhado, propriedade de aviso, tema/escala, teclado e erro em modal.
- `src/components/ui/sonner.tsx`: confirmações anteriores têm cor equivalente, mas apresentação/posição próprias.
- Chamadas `toast` das telas elegíveis; fonte e arquivos exatos preservados em `qa460/scope.json` junto às evidências externas da tarefa.
- Retornos locais em `ProductRowEditor`, `TableSplitControl`, `TablesPanel`, `DispatchPanel`, `DispatchReceiptControl` e `ChatPanel`; confirmação pública do catálogo e mensagem duplicada do financeiro.

A implementação deve compartilhar a apresentação, mantendo mecanismos existentes para avisos com ação e mensagens que precisam continuar junto ao seu controle. A autorização atual amplia a apresentação das mensagens elegíveis; não reabre a lógica funcional das decisões anteriores.
