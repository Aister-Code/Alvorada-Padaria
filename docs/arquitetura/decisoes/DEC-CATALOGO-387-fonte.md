# DEC-CATALOGO-387 — CTAs de confirmação física e correções na produção ampliada

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Nesta conversa o usuário perguntou onde aparece o aviso do setor e se o operador consegue abrir o pedido e registrar Corrigido na Produção. Sugeriu: “o cta pedido conferido seria melhor, nao? pois conferir dah a impressao que abrira uma tela para que seja conferido. verifique esse conceito em elegirveis tbm”.

A proposta apresentada e aprovada contém as substituições exatas:

| Texto atual | Texto aprovado |
| --- | --- |
| Conferir pedido (CTA principal) | Pedido conferido |
| Conferir novamente (CTA principal) | Pedido reconferido |
| Concluir preparo | Preparo concluído |
| Concluir meus itens | Meus itens prontos |
| Confirmar servido na mesa | Pedido servido |
| Confirmar retirada no balcão | Pedido retirado |

A proposta também identificou que Correções fica oculto com item ampliado e recomendou manter o mesmo acesso nessa visualização. Manteve “O pedido está completo e correto?”, “Sim, conferido”, “Não, informar problema”, “Corrigido”, “Pronto para retirada”, “Pronto para servir”, “Encaminhar à entrega” e “Autorizar retorno”. Estado somente após o registro confirmado pelo servidor.

Aprovação explícita do usuário: “Aprovado, implemente os CTAs sugeridos e mantenha Correções acessível com o item ampliado na Produção, em todos os elegíveis, dia e noite, preservando as permissões, confirmações e a autorização gerencial para retornar etapas.”

## Aplicação delimitada

1. Alterar somente os rótulos dos CTAs acima nos controles existentes de conferência, reconferência, preparo e serviço físico, incluindo variantes por item e por posto. Não alterar textos de diálogos, registros, próximos passos descritivos, estados, comandos ou payloads. O título do diálogo “Conferir pedido” permanece, pois a aprovação preserva as confirmações.
2. Usar o componente compartilhado OrderConferencePrimary/ConferenceConfirmation em Delivery, Balcão, Mesas, encomendas, catálogo interno e separação; os controles existentes de preparo propagam o texto aos mesmos destinos e à Produção, mantendo o caso parcial “Meus itens prontos”.
3. Manter montado o mesmo OrderCorrectionQueue com o mesmo escopo de credencial, unidade e posto quando o item estiver ampliado em ProductionBoard. Reutilizar o botão/diálogo canônico; não duplicar filas nem acrescentar acesso ou notificação a pessoas não autorizadas. Preservar o item ampliado e a navegação ao fechar a fila.
4. Mesmos textos e acesso nos modos dia/noite e em mobile/desktop, mantendo componentes, ícones e cores canônicos. Demais ações de iniciar, separar, encaminhar, autorizar e confirmar problema continuam existentes.
5. Preservar integralmente DEC385/386: confirmação explícita antes do registro de conferência, problema ao setor, Corrigido sem liberação automática, nova conferência designada e retorno de etapa somente gerencial. Nenhuma alteração de backend, permissões, dados reais, índices, codegen ou implantação de backend.
6. Validação por suítes existentes e regressão da fila com item ampliado, inspeção visual dia/noite, tipos/build e guard:all. Frontend local já disponível pode receber atualização via Vite. Sem staging, commit, push ou publicação externa.

## Fontes de código consultadas antes da alteração

- src/pages/operations/OrderConferenceBoard.tsx:375–376, 495–528, 567–598 — rótulos e diálogos canônicos.
- src/pages/operations/OrderPreparationControl.tsx:40–45; src/pages/production/ProductionItemCard.tsx:34–42; CatalogWorkPanel.tsx:520–529; PresencialWorkPanel.tsx:488–495 — preparo total/parcial e por item/posto.
- src/pages/production/ProductionBoard.tsx:323–356 — Correções dentro do bloco !zoom; src/pages/operations/OrderCorrectionQueue.tsx:28–35, 96–115 — filtro autorizado e diálogo existentes.
- src/pages/operations/OrderCorrectionActions.tsx:38–46, 140–175; convex/operations/conferenceCorrections.ts:55–82, 117–129 — Corrigido e autorização gerencial preservados.
- docs/arquitetura/decisoes/DEC-CATALOGO-385-fonte.md e DEC-CATALOGO-386-fonte.md — regras anteriores mantidas; DEC387 substitui apenas os rótulos principais acima.
