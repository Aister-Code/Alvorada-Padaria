# DEC-CATALOGO-438 — Cabeçalho de Mesas e Balcão alinhado à principal

## Fonte humana e evidência

Em 22/10/2026, nesta conversa, o usuário mostrou a tela Mesas → Servidos no screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-4e969573-c053-44ae-bc5f-c933178fd2a2.jpg`. Pediu: “antes, vamos ajustar esse cabecalho da tela? esta desajustado e eu nao sei se os icones estao com as funcoes organizadas conforme hierarquia que fizemos para a tela principal, poderia avaliar e dar o feedback enumerado com a solucao sugerida?”. Após a proposta abaixo, aprovou literalmente: “implemente”.

Referências aprovadas anteriores: DEC-CATALOGO-432 (hierarquia geral e avisos sem duplicidade) e DEC-CATALOGO-429 (título de 22 px e Lista antes de Grade).

## Proposta apresentada e agora aprovada

1. Título específico **Mesas** ou **Balcão**, conforme o contexto real, com 22 px e escala de leitura. Etapa **Servidos · 2**, por exemplo, somente em um seletor abaixo do cabeçalho. Contexto combinado/histórico conserva identificação factual.
2. Cabeçalho compacto **Voltar · nome do setor · Cardápio · menu ☰**. O menu deve reutilizar o menu geral da principal, com Ajuda, Saúde e Histórico e central quando disponíveis. Aparência/zoom e preferências permanecem no perfil da principal, sem um segundo menu ☰ com significado diferente. Reutilizar o Cardápio autorizado existente e conservar o retorno.
3. Retirar o botão PDV destacado. Preservar acesso por **⋮ → Novo atendimento no PDV**, utilizando a navegação atual e as mesmas permissões.
4. Um único seletor de etapa com chevron substitui o título clicável e o ícone de filas redundantes. Preservar filas autorizadas, contagens factuais, avisos de novidade, foco e mudanças de etapa somente por clique.
5. Conversas da etapa continuam visíveis como **Mensagens**, na área de avisos do conteúdo, com indicação factual de novidade e sem novo contador global ou mudança de leitura. Não esconder mensagens em menu.
6. Remover a faixa repetida “Mesas · Servidos” e o botão grande “Limpar filtro”. O seletor oferece **Todas as mesas** ou **Todos do balcão** para retornar à visão do setor, preservando a operação de navegação existente.
7. Lista antes de Grade, no corpo da página e com os controles canônicos de superfície. Conservar preferência de formato das filas, alvos de toque de 44 px e expansão dos pedidos; esta decisão não estende a regra de reinício em Lista da principal a todas as filas.
8. Avisos rotineiros de correção contextualizados pelo setor factual do registro, sem inferir setor por nome/ID ou pelo pedido visível. Apresentar **A corrigir · Mesas** ou **A corrigir · Balcão**, usando a consulta autorizada já existente. Manter autorizações urgentes globais, som/vibração, histórico e acesso à central; sem duplicar consultas ou efeitos. Contexto combinado usa avisos da operação claramente identificados.
9. Layout responsivo com cabeçalho oliva compacto, um filete suave e conteúdo alinhado, sem caixas repetidas. Dia segue a superfície clara da principal; noite segue grafite, oliva e controles cinza canônicos. Em larguras pequenas e leitura ampliada, permitir quebra organizada dos controles em vez de comprimir texto ou toque.

## Delimitação e validação

Aplicar à página presencial e aos componentes compartilhados por opções explícitas, preservando os consumidores antigos que não adotam esse cabeçalho. Reutilizar os menus, picker, busca, avisos e conversas canônicos antes de criar composição. Não alterar backend, schema, autenticação, credenciais, permissões, catálogo, preços ou pedidos de teste #000007/#000008. Uma extensão opcional da navegação interna pode encaminhar Histórico e central ao mesmo callback já existente na App.

Contrato `.codex/current-task.yaml`, tarefa `cabecalho-presencial-hierarquia-438`. Baseline externo capturado antes das alterações em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa438/before.json`. Registrar validações em `438-validacao.md`, verificar componentes reais em dia/noite e escalas/larguras mobile, testes de navegação e escopo dos avisos, tipos, lint, build e `npm run guard:all`. Preview isolado usa dados ilustrativos, intercepta todas as escritas e não cria sessão. O ERP real conserva os dois atendimentos para o teste humano. Sem staging, commit ou push.
