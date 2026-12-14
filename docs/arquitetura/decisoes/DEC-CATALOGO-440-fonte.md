# DEC-CATALOGO-440 — Cabeçalho e mapa de mesas

## Fonte verificável e aprovação

Na conversa local, o usuário solicitou: “Mostre no visualize o cabeçalho e o mapa de mesas, com ícones maiores, A corrigir destacado e número da mesa primeiro, mostrando livres e ocupadas, dia e noite, para validarmos antes de implementar.” A proposta apresentada está preservada integralmente em `440-proposta-aprovada.html`, cópia de `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/mesas-cabecalho-e-mapa.html`.

Aprovação literal seguinte: **“Aprovado, registre a decisão e implemente o cabeçalho e o mapa de mesas, com ícones maiores, A corrigir destacado e número da mesa primeiro, dia e noite. Atualize o preview mobile para eu conferir antes de seguirmos.”**

## Composição e comportamento aprovados

1. Manter o cabeçalho integrado canônico de Mesas/Balcão da DEC439: retorno e título, Cardápio autorizado, Mensagens, lupa e menu único. Ampliar os desenhos dos atalhos para 24 px, preservando alvos de pelo menos 44 px, permissões, foco, escala de leitura e quebra organizada no mobile.
2. No cabeçalho, A corrigir apresenta texto, quantidade factual distinta e chevron em cápsula coral de cerca de 32 px dentro do alvo de 44 px. Dia: fundo `#ffd8ca`, texto `#6d3029`; noite: fundo `#ecb4a6`, texto `#472b2d`. Preservar lista canônica, agrupamentos, Acompanhamento, Histórico e autorizações; abrir não altera pendências.
3. O seletor identifica o mapa como Mapa de mesas. A entrada geral de Mesas mostra somente o mapa, sem repetir a fila de pedidos abaixo. As etapas específicas, inclusive Servidos, continuam acessíveis pelo seletor existente.
4. Mapa canônico com áreas Salão/Calçada disponíveis, filtros Todas/Livres/Ocupadas e número da mesa em primeiro plano. Dois cartões por linha no mobile, contorno neutro de 1,5 px, superfícies claras/grafite, situação escrita e cor discreta: Livre ou Ocupada, com quantidade real de contas quando ocupada. Usar somente mesas ativas e comandas existentes. Grupos existentes permanecem juntos, sem fundir contas. Lista/Grade e configuração/agrupamento existentes ficam no menu único.
5. Tocar uma mesa utiliza a navegação real existente para suas comandas e abertura. Número da mesa precede cliente e pedido nas filas de Mesas, detalhes e avisos elegíveis. Salão/Calçada distingue números iguais. Preservar fallback factual quando não houver número, sem inventá-lo.
6. Pesquisa por número deve localizar também mesa livre. Busca por cliente/pedido continua autorizada no servidor; a ocupação sempre deriva da consulta completa, para não apresentar conta não encontrada como mesa livre. Filtros de apresentação não escrevem registros.

## Limites e decisões anteriores

Atualiza somente apresentação/navegação autorizada da DEC439: substitui o resumo âmbar sem preenchimento por cápsula coral e explicita mapa/mesa primeiro. Preserva semântica e acompanhamento da DEC435, hierarquia da DEC432 e escala da DEC429. Reutilizar primitivos e componentes canônicos, sem mudar login, permissões, pagamentos, criação de comandas, critérios de ocupação, agrupamento ou troca/correção de itens.

Os dados da proposta são ilustrativos. Não autorizam criar, liberar, agrupar ou pagar mesas reais, nem executar a troca dos pedidos #000007/Mesa 12 e #000008/Mesa 13. A validação de acertos parciais e da troca pelo garçom permanece para etapa posterior.

Linha de base anterior externa em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa440/before.json`; contrato `mesas-cabecalho-mapa-440`. Preservar as alterações anteriores e validar código, navegação, isolamento, temas, leitura ampliada, largura mobile e `npm run guard:all`. Sem staging, commit ou push.
