# DEC-CATALOGO-251 — Cardápio, Delivery e Lista de preços

Status: approved_later. Fonte verificável: conversa local após DEC-CATALOGO-250, em 2026-10-05/06.

## Conversa e aprovação literal

O usuário propôs: “creio que o pedido deva chegar em Delivery, pois é a origem do pedido. o que vc acha?”. A resposta recomendou Delivery como central dos pedidos feitos à distância, incluindo retirada no balcão; origem Cardápio e modalidade Entrega/Retirada continuariam distintas. Foram enumerados Recebidos (conferir/aceitar), Em preparo (cozinha/separação), Prontos (entrega/retirada), Entregas (operação do entregador) e Histórico (consulta dos registros). Explicou-se que Delivery legado contém apenas pedidos prontos/em rota e que é necessário conectar o recebimento novo, preservando aceite/preparo/permissões/histórico e sem duplicar pedidos.

O usuário respondeu “otimo” e propôs padronizar o nome mais prático e usar Lista de preços na consulta interna, para acompanhar preços e vender no balcão. A resposta apresentou: Delivery para recebimento/acompanhamento, Lista de preços para buscar produtos/consultar preços/iniciar venda e Ver cardápio para a apresentação do cliente. Selecionar produto pode encaminhá-lo à Venda existente, reaproveitando regras/registros; alteração de preços permanece restrita a autorizados.

O usuário perguntou qual termo manter. A resposta recomendou **Cardápio** para apresentação ao cliente e configuração pelo gerente, **Delivery** para recebimento/acompanhamento e **Lista de preços** para consulta interna e apoio ao balcão. Botões Cardápio/Ver cardápio, sem “online” ou “digital”.

Aprovação literal final: **“apenas cardapio, pode implementar o que aprovamos”**.

## Escopo aplicado

1. Padronizar a copy visível atual como Cardápio, sem renomear identificadores técnicos, caminhos internos, tabelas ou APIs. /cardapio e o alias /catalogo preservam acesso público. Acesso/configurações do gerente e convite Ver cardápio usam o nome aprovado; ajustes já construídos permanecem os mesmos.
2. Delivery recebe o mesmo painel de conferência/aceite da Matriz, com contador real de pendentes no atalho e mesma sessão/perfil/mode. O módulo da equipe permite ao atendente autorizado abrir esse recebimento. Filial e perfis que só possuem a operação antiga continuam pelo fluxo legado; não ampliar permissões das mutações legadas.
3. Recebidos, Em preparo, Prontos, Entregas e Histórico são visões do mesmo registro v2. Em preparo inclui aceitos aguardando início e em preparo real; mostrar Pedido aceito nesse intervalo apenas ao operador. Prontos considera todos os setores; Entregas mostra prontos com modalidade entrega; Histórico inclui as solicitações anteriores em ordem recente. Não declarar saída/entrega/pagamento que ainda não existem nos estados atuais. Separação mantém seu painel canônico. Produção permanece protegida.
4. Saída física, ocorrência, recebimento/prestação de contas e conclusão financeira permanecem nas etapas próprias do checklist. A proposta de centralização não autoriza inventar esses eventos/estados ou enviar pedidos v2 às mutações v1. Conexão legada permanece disponível pelo acesso anterior de Pedidos; não duplicar nem converter recibos silenciosamente.
5. Lista de preços consulta a fonte física já aprovada (listProducts/listCategories), preços confirmados, opções/tamanhos/volumes e pendências reais. Não atribuir zero ou presumir opção/preço. Filtro e busca reutilizam Button/Input/tokens; seleção explícita de produto/opção encaminha à Venda existente, sem abrir pedido ou gravar item automaticamente.
6. Na Venda, manter seleção de cliente, CPF/autorização, canal/modalidade, idempotência, carrinho, backend e auditoria existentes. Apenas o encaminhamento selecionado usa catalogSelections, resolvedor já presente e autoritativo; não usar o preço recebido da interface como autorização. Distinguir opções no incremento para não juntar tamanhos diferentes. Não implementar nova política de desconto, customização, financeiro ou edição de preços nesta tarefa.
7. Reutilizar CatalogReadingSurface, HeaderSurfaceBackButton, Button/Input, tokens de leitura, OrderHistoryPage/OrderDetail/TrackingBoundary, CatalogReceptionPanel/CatalogAcceptance e CatalogWorkPanel. Consultas privadas revalidam credencial/unidade/perfil; troca de sessão/visão desmonta seleção/páginas. Não criar variantes de controles equivalentes.
8. Preservar baseline anterior suja, protegidos/configurações/schema, Filial, dados/recibos/eventos, fluxos legados, decisões anteriores e próximos checkpoints. Sem reset/exclusão, pedido/login/mensagem/pagamento comercial de teste, staging, commit ou push.

## Fontes locais

- DEC-CATALOGO-250-fonte.md: área e componentes canônicos anteriores.
- DEC-CATALOGO-249-fonte.md: preparo real por item/setor e limites até Pronto.
- DEC-CATALOGO-248-fonte.md: recibo/aceite único e v2 independente dos endpoints legados.
- src/pages/catalog-reception/page.tsx; src/pages/whatsapp/CatalogReceptionPanel.tsx; src/pages/catalog/_components/OrderTracking.tsx: layout, cards, detalhe, leitura e erro existentes.
- src/pages/production/CatalogWorkPanel.tsx: separação reutilizada sem alterar produção.
- src/pages/dashboard/page.tsx: quatro configurações do gerente existentes e navegação.
- convex/catalog/list.ts; convex/catalog/helpers.ts: produtos/opções/condições da fonte física.
- convex/venda/pedidos.ts: catalogSelections, resolvedor de preço/opção, transações/eventos existentes.
- src/pages/venda/page.tsx; src/pages/venda/_components/NovoPedidoModal.tsx: venda, cadastro/cliente e escolha explícita existentes.
- docs/arquitetura/planos/Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md: checkpoint 6.5 e entrega/recebimento futuras.
- %TEMP%/alvorada-delivery251-before.json: baseline congelada antes de alterações funcionais.

## Validações obrigatórias

Testar filtragem/paginação real por etapa/modalidade, pedido único, aceite/preparo entre visões, credencial/perfil/unidade/revogação e ausência de escrita nas consultas. Testar Lista de preços com opções, preço ausente/zero confirmado/indisponibilidade, busca, encaminhamento sem escrita e Venda com resolvedor existente em banco isolado. Regressões anteriores, TypeScript/build/lint/guard:all, copy e escopo/protegidos. QA responsiva sem criar registros comerciais no preview. Ativar somente backend local após conferir bundle/dados. Documentar resultados e limites reais, mantendo próximos checkpoints.

## Conferência final de nomenclatura

Também normalizar a preferência contextual Cardápio digital (src/pages/whatsapp/page.tsx) e o rótulo do canal catalogo passado ao DashboardHeader. A apresentação usa Cardápio; o inventário operacional protegido, seus IDs, condições e pesos permanecem byte a byte intactos. Texto de pendência Preço indisponível reaproveitado do card de produto em src/pages/catalog/page.tsx (linha 6363 na baseline).

## Resultado e evidências finais

Concluídos os acessos aprovados: **Cardápio** para configurações/apresentação, **Delivery** para Recebidos/Em preparo/Prontos/Entregas/Histórico e Separação, **Lista de preços** para produtos/opções confirmados e encaminhamento explícito à Venda existente. Consulta/seleção não abrem pedido nem gravam item; servidor resolve os preços, opções distintas não são reunidas. Filial e perfis da operação legada conservam seu caminho anterior. Nenhum estado de saída/entrega/pagamento foi inventado.

Validação: **902 testes/54 arquivos**, 30 testes novos, mais 10 testes do último ajuste de copy; TypeScript/build/lint/guard:all. Na rodada inicial com build/lint simultâneos, uma espera pela tela Pagamento falhou; passou isoladamente e na rodada completa exclusiva, sem modificar o fluxo ou testes protegidos. Aviso anterior de chunk permanece. Copy pública/Atendimento conferida por comparação exata; 18 declarações anteriores de tracking preservadas.

Backend local atualizado: 75 módulos, 74 núcleos anteriores idênticos e somente tracking com nova consulta de leitura. **47 tabelas/515 registros integralmente preservados**, sem novas tabelas, pedidos, vendas, logins ou operações comerciais de teste. 1.279 arquivos protegidos, duas configurações, schema, inventário, planos anteriores, decisões, HEAD/branch e staging vazio intactos. Desktop 5173 e mobile LAN 5174 conferidos; oito leituras privadas sem autorização recusadas. Sessão existente do gerente verificou configurações, preços/opções, encaminhamento sem atendimento automático, mesmo protocolo em Recebidos/Histórico, filas por etapa e Separação. Layout medido em 319/1280 px, abas de 44 px e sem excesso de largura; override restaurado. Captura final em %TEMP%/alvorada-delivery251-live-delivery.png; provas em %TEMP%/alvorada-delivery251-proof.json. Sem staging/commit/push. Próximo checkpoint **6.5** e etapas de entregador/recebimento/financeiro mantidos.
