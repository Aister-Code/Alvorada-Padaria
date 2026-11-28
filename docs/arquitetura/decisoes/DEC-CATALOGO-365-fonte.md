# DEC-CATALOGO-365 — Painel principal por setores

Status: approved_later. Fonte: usuário nesta conversa, 15/10/2026: “aprovado, implemente os seis pontos no painel principal do gerente, com Grade/Lista e as cores por setor, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta imediatamente anterior aprovada:

1. Grade com quatro setores em duas colunas; Lista com setores em largura inteira e resumo horizontal.
2. Um seletor no cabeçalho do resumo, com preferência no aparelho independente da escolha nas filas.
3. Delivery laranja queimado; Balcão oliva; Mesas azul petróleo; Pendências violeta. Ícone, faixa superior e fundo suave, com letras/contadores legíveis.
4. Resumo com nome, quantidade em andamento e informações prioritárias; expansão em largura inteira mostrando todas as etapas e acessos existentes, preservando conversas.
5. Pendências reúne cancelamentos, devoluções e outros assuntos autorizados, contando somente o que aguarda ação, sem repetir registros no total. Preservar acesso às próprias solicitações e caminhos de análise já existentes.
6. Urgência vermelha/âmbar preservada, com nome/ícone além da cor, dia/noite com contraste. Manter autorizações, usuários, dados, regras de preparo, caixa, chat, alertas e rodapé.

Fonte visual aprovada: painel-setores-grade-lista-cores.html no diretório local de visualizações desta conversa. Evidências existentes: ManagerSummary.tsx (etapas e conversas), OrderQueueLayout.tsx (seletor canônico), dashboard/page.tsx (acessos e gates), administration/central.ts (entries/actionable com autorização, recibos e contagem), AttentionCenterPanel.tsx/AdministrativeInbox.tsx (destinos de análise). Cópias e hashes anteriores em qa365/before-source e source-before.json.

Implementação técnica dentro do escopo: reutilizar o seletor canônico com chave independente do painel; criar um componente compartilhado para os novos resumos equivalentes. Pendências usa agrupamento aditivo da consulta existente da Central, derivado dos mesmos registros autorizados/actionable, sem novas leituras em banco nem novas permissões. Somente entradas pendentes de decisão/financeiro da Matriz seguem atalhos específicos já disponíveis; respostas próprias e demais assuntos continuam no agrupamento da Central. Filtro opcional de outros assuntos reutiliza a mesma lista/seleção autorizada. Não alterar ciclo de vida de pendências ou dar ciência ao expandir um card.

A aprovação autoriza contrato, decisão e linha de base antes das edições. Ativação somente local após validações e cópias antes/depois na pasta qa334 já autorizada, sem modificar banco, schema ou gerados. Não navegar no preview ERP anteriormente negado; validar visualmente com componentes reais em fixture isolada. Sem staging, commit, push, HTTPS ou operação de pedidos reais.
