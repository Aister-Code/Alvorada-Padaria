# DEC-CATALOGO-373 — Cores de preparo, Conferido e navegação entre etapas

Status: approved_later. Aprovação explícita nesta conversa em 16/10/2026: “aprovado, implemente os quatro ajustes em todos os elegíveis, no modo dia e noite, com navegação anterior e próxima no rodapé, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta aprovada imediatamente anterior:

1. Iniciar preparo em laranja, com ícone de iniciar.
2. Concluir preparo em verde, com ícone de conclusão.
3. Conferido substitui Conferir e liberar. O toque registra responsável e horário; após salvar, aparece a confirmação verde.
4. Rodapé da etapa: anterior e seguinte com nomes e contagens das filas. A navegação respeita os acessos; os botões dos cards continuam registrando cada ação do pedido.

Fonte visual local: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/preparo-conferido-navegacao-etapas.html`, SHA-256 `389154f8dd1b6bac48fc2a1ba28f7def62fd453b29252e54850a8643f9d0c4f4`. Cópia preservada em `qa373/approved-mockup.html` na mesma pasta da conversa.

Implementação: usar um único botão compartilhado sobre o Button canônico para distinguir start/complete em OrderPreparationControl, ProductionItemCard, CatalogWorkPanel e PresencialWorkPanel. Preservar labels específicos de itens/parcial/separação, callbacks, disabled, busy, bloqueio de duplo toque, fingerprints, versões e mensagens existentes. As duas fases usam também Play/CircleCheck, sem depender só de cor. Verde de concluir usa a paleta do mockup, com contraste equivalente em dia/noite.

No controle canônico de conferência, usar Conferido no CTA, Pedido conferido. no sucesso e Conferido no estado resumido. Preservar a ação técnica release, revisão obrigatória, responsável designado, integridade do conteúdo, autor/horário e significado do histórico existente. Não reescrever eventos passados ou backend.

Um único rodapé compartilhado recebe somente opções já existentes da tela autorizada e usa os mesmos callbacks de navegação do cabeçalho. Não faz mutações, nem antecipa status, recebimento, saída ou pagamento. Delivery principal: Recebidos, Em preparo, Prontos, Entrega, Concluídos. Balcão: Abertos, Em preparo, Prontos, Entregues, Concluídos. Mesas: Abertos, Em preparo, Prontos, Servidos, Concluídos. Entregador: sequência existente do próprio painel, incluindo acerto autorizado. Contagens desconhecidas continuam desconhecidas; zero não bloqueia consulta permitida. Extremos mostram somente o vizinho existente. Consultas Todos/Histórico, filtros de posto e telas de mesa/comanda aberta não recebem sequência artificial. Na consulta conjunta Balcão e Mesas, o trecho comum termina em Prontos; Entregues e Servidos são destinos alternativos, nunca etapas sucessivas. Com canal definido, manter a sequência completa correspondente.

Rodapés principais fora da área de rolagem, dentro da superfície operacional, com espaço para área segura do celular. Nas inclusões autônomas de DispatchPanel, reutilizar o mesmo componente sem duplicar o rodapé da página principal. Preservar Grade/Lista, seleção e filtros conforme a navegação existente, além de chat, impressão, cancelamento e feedbacks aprovados.

Referências: DEC-CATALOGO-372, 371, 370, 366 e 361 vigentes; fontes antes das edições em `qa373/before`. Autorizações de usuário, PINs, perfis, postos, unidade, backend, dados reais, schema, índices e ambiente permanecem protegidos. Contrato e linha de base capturados antes da implementação. QA isolado, sem navegação automatizada ou mutações em pedidos reais, sem staging, commit, push ou publicação HTTPS.

Ajuste técnico da validação em fonte G: utilizar `footerActionFullWidth` já existente da DEC-CATALOGO-372 nos consumidores de preparo e conferência, como no CTA de largura total do mockup aprovado. Assim, ícone e texto não dividem o espaço estreito com o chevron da Grade. Incluídos os consumidores OrderTracking e TablesPanel no contrato antes de alterá-los, verificando seus hashes originais. A captura e todos os hashes de origem permanecem preservados; não há componente ou variante nova de card.
