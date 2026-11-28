# DEC-CATALOGO-442 — Completar Servidos e menu do mapa aprovado

## Solicitação e evidência verificável

Usuário: **“as mesas ainda nao aparecem conforme o visualiuze (veja o print), e o layout tbm esta faltando alguns elementeos, confira”**. Print: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-11e6e185-7288-4ab7-9135-420cc566685c.jpg. A captura apresenta Servidos · 2, duas fichas estreitas, caixa interna de itens/total, ícones de impressão/cancelamento na frente e rodapé Prontos/Concluídos. Seu SHA256 é FD10F368CAE47F3E608C10DB2B8F10AD3F9D6CD9E11144D266F5A8878B9640F4, igual à captura anterior; isso não prova falha de cache nem o estado atualizado do celular. A discrepância de código é verificável independentemente da captura.

Aprovação anterior literal da DEC440: “Aprovado, registre a decisão e implemente o cabeçalho e o mapa de mesas, com ícones maiores, A corrigir destacado e número da mesa primeiro, dia e noite. Atualize o preview mobile para eu conferir antes de seguirmos.”

Fonte visual preservada: 440-proposta-aprovada.html. Além do mapa, as linhas 85–88 definem fichas de Servidos com contorno de 1.5 px, raio de 17 px, padding de 16 px, título/valor de 23 px. A função servedContent, linhas 192–195, dispõe uma ficha por linha, mesa primeiro, cliente, pedido/área e itens/total/chevron sem caixa interna. O menu em panelContent, linha 201, oferece Mapa de mesas e Servidos. O retorno em data-back, perto da linha 234, leva ao mapa. Esses trechos ficaram incompletos na implementação de DEC440/441.

## Correção da implementação já aprovada

1. Servidos de Mesas inicia em Lista de uma coluna com preferência própria, independente da preferência antiga de outras filas. Lista/Grade continuam disponíveis; a escolha manual é preservada. Reutilizar layout e cartão canônicos com apresentação de mesas opt-in, sem variantes locais de botões.
2. Ficha limpa: mesa em destaque, cliente, Pedido e área, itens/total e chevron de 44 px na mesma faixa, sem caixa interna nem faixa avulsa de impressão/cancelamento. Preservar protocolos, valores oficiais, paginação, consultas privadas e conteúdo operacional ao expandir.
3. Agrupar as ferramentas existentes no menu canônico ⋮ da ficha, mantendo impressão, histórico, correção/troca e cancelamento com as mesmas condições e autorizações. O nome ou a existência de um menu não concede nenhuma permissão.
4. No menu único de Mesas, oferecer diretamente Mapa de mesas e Servidos. Em Servidos, Voltar leva ao mapa; o rodapé sequencial antigo fica fora dessa tela de consulta. Demais etapas continuam disponíveis pelo seletor, sem redirecionamentos ocultos.
5. Não duplicar o mapa de ocupação dentro de Servidos. Mapa conserva áreas, filtros Todas/Livres/Ocupadas e situações/contas factuais da DEC440. Quantidade A corrigir mantém dado real, inclusive zero; exemplos visuais não justificam criar pendências.

## Limites e validação

Sem alterar App, backend, permissões, ativação/agrupamento de mesas, detalhes de abertura/comandas, pagamentos ou executar a troca dos pedidos #000007/#000008. Outras filas mantêm apresentação/preferência atual. Validar os componentes canônicos afetados e seus consumidores, modos dia/noite, mobile estreito/leitura ampliada e npm run guard:all. Preview isolado deve abrir na fila Servidos comparável ao print e permitir acessar o mapa pelo menu/retorno, com escritas bloqueadas e dados ilustrativos identificados.

Linha de base externa: C:/Users/aiste/AppData/Local/AlvoradaERP/qa442/before.json. Sem staging, commit ou push.
