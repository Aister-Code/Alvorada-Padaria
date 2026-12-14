# DEC-CATALOGO-365 — Painel gerencial por setores

Fonte: aprovação dos seis pontos registrada em DEC-CATALOGO-365-fonte.md e mockup aprovado `painel-setores-grade-lista-cores.html`. Evidências e linha de base em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa365`.

1. Quatro resumos no painel principal: Delivery, Balcão, Mesas e Pendências. Grade em duas colunas; Lista em largura inteira. O seletor é o componente canônico já utilizado nas filas.
2. A preferência do painel fica no aparelho, em chave própria; alternar o painel não altera o formato das filas. Falha de armazenamento usa preferência temporária sem impedir a interação.
3. Cores aprovadas em ícone, faixa e superfície suave: laranja queimado, oliva, azul petróleo e violeta. Nome e quantidade acompanham a cor. Os resumos operacionais contam pedidos em andamento, excluindo concluídos; o acesso aos concluídos permanece na expansão.
4. Um setor expandido por vez, em largura inteira, preservando todas as etapas, seus destinos, contagens mínimas e conversas. Sinal de conversa pendente também no setor recolhido. Indisponibilidade de dados aparece como traço, sem fabricar zero.
5. Pendências deriva os três grupos dos mesmos registros autorizados da Central. Cancelamentos e devoluções pendentes da Matriz têm os atalhos existentes; outras ações, inclusive respostas próprias, usam filtro da Central. A soma dos grupos equivale ao total. Abrir/expandir não registra ciência nem resolve assuntos. Acompanhamento das próprias solicitações preservado. Fora da Matriz não se oferecem os atalhos exclusivos da Matriz.
6. Autorizações, usuários, PINs, alertas persistentes, regras operacionais, preparo, caixa e rodapé preservados. Validação de dia/noite, larguras móveis/desktop e fonte ampliada feita em fixture isolada com componentes reais e transporte fictício, sem navegar no preview ERP anteriormente negado nem executar ações reais.

Decisões usadas: DEC-CATALOGO-365 (escopo atual); DEC-CATALOGO-364, 342, 363, 362, 361, 360, 359, 358, 357, 356, 354, 343 e 338 (compatibilidade e preservação das autorizações anteriores).

Validações concluídas:

- Interface: 90/90 testes aprovados em seis arquivos. Backend: 79/79 em cinco arquivos. Total: 169/169.
- Tipos frontend e backend, ESLint, Prettier, build e `npm run guard:all` aprovados. O build conserva o aviso de tamanho de bundle já existente.
- 52 cenários visuais com componentes reais em fixture isolada, dados e transporte fictícios: larguras 320, 390, 736 e 1280 px; dia/noite; Grade/Lista; expansão de cada setor; fonte ampliada em 320 px. Nenhum transbordamento horizontal ou erro de JavaScript. Capturas e medições em `qa365/visual-proof.json` e PNGs adjacentes. O fluxo de pedidos reais não foi operado; a conferência autenticada no celular continua disponível ao usuário.
- Auditoria do diff contra a linha de base: somente arquivos permitidos, nenhum arquivo protegido alterado, nenhum staging; branch e HEAD preservados.
- Ativação exclusivamente local em `http://127.0.0.1:3210`, após exportação completa com arquivos antes/depois, na pasta `qa334` já autorizada. Dry-run sem exclusão de índices; codegen desativado; nenhum schema/configuração/gerado alterado.
- Comparação das exportações: 819 registros antes e 819 depois, nenhuma tabela de negócio alterada, nenhuma tabela de schema adicionada. Prova em `qa365/data-preservation-proof.json`.
- Preview frontend em `http://127.0.0.1:5173`: resposta 200 na página e módulos alterados. Endpoints atualizados aceitam o novo filtro e rejeitam sessão fictícia no controle de autorização; nenhuma escrita em pedidos reais. Prova em `qa365/endpoint-proof.json`.

Os testes de navegação anteriores foram adaptados à expansão dos setores, às etapas já aprovadas e ao rótulo/fechamento canônico do menu. O ambiente de teste passou a simular o viewport móvel exigido pelo seletor. Nenhuma permissão de produção foi ampliada para acomodar testes.

Sem staging, commit ou push. Sem publicação HTTPS nesta tarefa.
