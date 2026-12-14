# DEC-CATALOGO-367 — Confirmação, transição e cancelamento

Status: approved_later. Fonte: usuário nesta conversa, 15/10/2026: “aprovado, implemente os oito pontos em todos os elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.” Refere-se à proposta imediatamente anterior sobre pedido pronto, substituição do card e ícone de cancelamento.

Oito pontos aprovados:
1. Mensagem central Pedido #000004 pronto, fundo verde suave, texto verde forte, confirmação e número destacado; pronto somente quando todos os itens necessários terminarem.
2. Conclusão parcial: Seus itens foram concluídos; continua em preparo.
3. Card concluído com contorno verde numa breve saída e ações bloqueadas durante a transição; status atualizado imediatamente.
4. Substituto mantém contorno tradicional e seu número recebe duas pulsações suaves, sem apagar o texto.
5. Destaque somente na substituição causada pela conclusão anterior; não repetir por horário, conversa, pagamento, paginação ou Grade/Lista.
6. Trocar Ban por comprovante com X; preservar Cancelar pedido/Solicitar cancelamento conforme autorização e lixeira para item.
7. Compartilhar nos elegíveis Delivery, Balcão, Mesas, Todos e Produção, sem alterar permissões, regras e histórico.
8. Tema dia/noite, fonte ampliada e movimento reduzido (destaque estático temporário).

Evidências locais: OrderPreparationControl.tsx, CatalogOperationFeedbackProvider e CheckoutSaveFeedback.tsx (aviso central); ProductionBoard/CatalogWorkPanel/PresencialWorkPanel (acessos de preparo); OrderSummaryCard e OrderQueueLayout (identidade, número e estrutura dos cards); OrderActionsMenu.tsx usa Ban no cancelamento integrado. Backend: preparation.ts, presencialPreparation.ts, production/board.ts e cardPreparation.ts validam e gravam as ações; preparação concluída é factual em preparationReadyAt ou status presencial pronto. Cópias e hashes anteriores em qa367/before-source e source-before.json.

Implementação autorizada: metadados aditivos de conclusão no retorno das mutations, derivados do pedido após os handlers existentes; sem mudar autorizações, escritas, schema ou eventos. Feedback e transição compartilhados, por identidade estável do pedido/card e conclusão confirmada. Fotografia visual inerte e temporária não altera o DOM controlado pelo React, a posição da fila, seleção ou rascunhos. O novo número só é destacado se o próximo card corresponde à substituição esperada; descartado em troca de contexto/sessão. Duas pulsações finitas com opacidade preservada e alternativa estática para movimento reduzido. Biblioteca local não exporta ReceiptX: compor Receipt e X da mesma biblioteca para a forma visual aprovada, sem adicionar dependência ou mudar controle canônico.

A aprovação autoriza contrato, decisão e linha de base. Ativar somente no preview local após validações e backups antes/depois na pasta qa334 já autorizada. Não navegar no ERP anteriormente negado; QA em fixture isolada e testes fictícios. Não operar pedidos reais, alterar usuários/PINs/permissões reais, schema, gerados, ambiente ou índices. Sem staging, commit, push ou HTTPS.
