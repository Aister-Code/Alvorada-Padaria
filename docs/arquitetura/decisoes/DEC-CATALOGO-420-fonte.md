# DEC-CATALOGO-420 — Implementação das telas de Recebidos validadas

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

Após a apresentação da 01.03, o usuário autorizou: “aprovado, implemente para observarmos no mobile funcionando”. A solicitação dá continuidade às validações expressas de 01.01 e 00.01–00.03 em DEC-CATALOGO-418, de 01.02 em DEC-CATALOGO-419 e da proposta 01.03 apresentada nesta conversa.

A proposta 01.03 aprovada contém: uma expansão para ver os itens; escolhas e observações visíveis com quantidades/unidades/preços; distinção de cada metade e da pizza inteira; composição original em consulta secundária no Atendimento; menos caixas/divisórias e ferramentas em menus condicionais; ação principal após os itens e informações de apoio depois. A aprovação inclui os modos dia e noite.

Comparações locais que acompanham as propostas: recebidos-comparacao.html, cartao-resumido-comparacao.html e pedido-expandido-comparacao.html em C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/. As fontes DEC-CATALOGO-418/419 preservam a aprovação anterior e as referências; o relatório 419-validacao.md identifica o hash da apresentação da 01.03.

## Escopo de implementação autorizado

- Registrar a validação de 01.03 e executar o lote validado de 01.01–01.03 e 00.01–00.03 para observação no preview mobile.
- Identificar Atendimento/Recebidos, iniciar Recebidos em Lista no celular mantendo Grade e a escolha posterior do usuário, sem mudar as outras filas por inferência.
- Aplicar no componente canônico do cartão a identificação compacta, quantidade/total sem caixa interna, uma ação principal, conversa/expansão tonais e ferramentas secundárias condicionais. Manter a instância do CTA enquanto abre/recolhe.
- Abrir os itens na primeira expansão em Recebidos; usar leitura simples por item com escolhas/observações antes da composição original consultável. Preservar receitas visíveis nos contextos de Produção que não foram revisados.
- Agrupar avisos pelo vínculo de pedido comprovado, separar contagem de pedidos e atualizações e preservar as entradas/fingerprints. Compactar sua apresentação e manter pendências impeditivas perceptíveis. Retirar Ciente de correções; manter apenas as ações admitidas pelo servidor.
- A projeção de notificações pode transportar vínculo e metadados factuais já autorizados para o destinatário, inclusive ligar a resposta de impedimento à conferência que a originou. Não ampliar consultas, destinatários ou permissões; não alterar a mutação de ciência para aceitar correções.
- Preservar fila/busca ao abrir e voltar da Central, sem substituir o pedido certo pelo número extraído de texto. Preservar carregamento, falhas, validações, versões, autorização e processos comerciais/operacionais.
- Usar musgo no dia e controles cinza sobre grafite à noite, conforme DEC-CATALOGO-407/408/409. Reutilizar controles/diálogos canônicos e manter acessibilidade e toque.
- Atualizar/verificar o preview local HTTPS existente para que o usuário observe a implementação no celular. Não alterar credenciais, criar sessão substituta, operar pedidos reais ou publicar serviço externo. Testes isolados podem usar fixtures identificadas, sem acesso ao banco real.
- Capturar a linha de base, tocar somente allowed_files e executar testes relevantes, build e npm run guard:all. Sem staging, commit ou push.

## Fontes de implementação

docs/arquitetura/jornada-do-pedido/01-entrada-atendimento.md e 00-mapa-e-checklist.md; componentes OrderQueueLayout, OrderSummaryCard, CatalogOperationalOrderCard, InlineOrderSection, OrderItemCard, OrderItemsPreview, OperationalOrderContact, ProductionPrintControl, OrderActionsMenu, OperationalQueuePicker e OperationalOrderSearch; AdministrativeArrivalNotice/ReadBoundary; contracts e notificationSnapshot/acknowledgeNotification em convex/administration; integração da Central em App.tsx. As decisões operacionais 389/395/397/412/413/414 permanecem preservadas.

O aceite final do resultado no aparelho depende da observação do usuário. A implementação deste lote não valida por antecipação 01.04 e os demais checkpoints.
