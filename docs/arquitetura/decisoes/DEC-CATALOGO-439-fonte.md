# DEC-CATALOGO-439 — Cabeçalho integrado com atalhos e correções identificadas

## Fonte e aprovação

Nesta conversa, em 22/10/2026, o usuário pediu a integração da etapa ao cabeçalho e a união do menu contextual ⋮ ao menu geral ☰. Depois solicitou Mensagens e lupa ao lado do Cardápio e o resumo das correções abaixo dos ícones da direita. A proposta interativa foi apresentada em `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/cabecalho-atalhos-e-correcoes.html`.

O usuário refinou o resumo: “a corrigr poderia ficar numa espessura estilo servidos, porem com cor diferente”. Em seguida corrigiu a identificação: “teria que escrever a corrigir antes do numero, pois nao da pra saber apenas com o numero. imagine um operador olhando pra essa tela atual, ele consegue trabalhar?”. A prévia final foi ajustada para **A corrigir · 2 ⌄**, com texto, número e chevron, sem o bloco preenchido anterior. Aprovação literal após essa revisão: **“aprovado, implemente”**.

A cópia local verificável da proposta final está em `439-proposta-aprovada.html`. Seus exemplos de nomes, pedidos, preços e motivos são ilustrativos: não autorizam criação ou alteração de atendimentos reais.

## Composição aprovada

1. Cabeçalho de **Mesas/Balcão** com Voltar e título de 22 px à esquerda; **Cardápio → Mensagens → Pesquisar → ☰** à direita, somente conforme disponibilidade e permissões já existentes. Manter nomes acessíveis nos ícones e o sinal factual de novidade das mensagens.
2. Etapa e contagem reais, com chevron, na parte inferior esquerda do mesmo cabeçalho. Eliminar a barra de ferramentas separada no conteúdo. O seletor canônico conserva opções, filas autorizadas, retorno e foco.
3. **A corrigir · quantidade ⌄** na parte inferior direita, identificando a função antes do número. Mesma tipografia e peso da etapa: base de 13 px, peso 500 e escala existente. Âmbar claro sobre oliva, sem caixa preenchida. Alvos de toque de pelo menos 44 px. Em leitura ampliada/largura estreita, permitir quebra organizada sem cortar texto.
4. O resumo usa a consulta autorizada atual e a contagem distinta de pedidos do setor factual. Abrir a lista canônica existente com título **A corrigir · Mesas/Balcão**, nomes antes dos números e expansão dos motivos. Preservar agrupamento visual, Acompanhamento, Histórico, registros e ações autorizadas. Não resolver ou registrar ciência ao abrir.
5. A lupa abre o campo canônico de busca no conteúdo, com contorno suave e foco para digitar. Fechar ou Escape limpa a consulta e retorna o foco à lupa. A busca mantém o tratamento atual de seleção/paginação e a consulta no servidor. Não criar segunda busca dentro de Mensagens ou A corrigir.
6. Um único **☰** reúne **Nesta tela** (Lista, depois Grade; Novo atendimento no PDV) e **Geral** (Histórico e central, Saúde e Ajuda existentes). Eliminar o menu ⋮ contextual duplicado da tela. Ações específicas de cada pedido/pendência mantêm seus menus próprios. Preferências das filas, permissões e callbacks existentes são preservados.
7. Aplicar a mesma composição aos contextos equivalentes de Mesas e Balcão da página presencial. Contexto combinado/Histórico conserva identificação factual. Os componentes canônicos recebem opções explícitas; consumidores de outros módulos continuam com a composição existente, sem extensão visual não aprovada.
8. Dia e noite seguem a proposta: oliva no cabeçalho, superfícies claras/grafite e controles musgo/cinza existentes. Preservar avisos urgentes e seus efeitos, catálogo autorizado, backend, autenticação e regras operacionais.

## Relação com decisões anteriores e limites

Esta decisão atualiza a composição do cabeçalho presencial da DEC-CATALOGO-438: a etapa sai da barra do conteúdo, Mensagens passa a ícone no cabeçalho, busca passa a ser revelada pela lupa e o PDV compartilha o ☰ com Lista/Grade e os itens gerais. Permanecem as permissões e a identificação por setor da DEC438, a semântica de A corrigir da DEC435, a hierarquia da DEC432 e a escala/título da DEC429.

Não alterar os pedidos de teste #000007/Mesa 12 e #000008/Mesa 13, preços, mídias, cadastro, schema, autenticação, credenciais ou permissões. Preview isolado pode demonstrar os componentes reais usando dados ilustrativos e gravações bloqueadas. Baseline anterior externa em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa439/before.json`; contrato `cabecalho-atalhos-correcoes-439`. Validar navegação, filtros, foco, correções por setor e autorizações globais, leitura/larguras mobile dia/noite, tipos, lint, build e `npm run guard:all`. Sem staging, commit ou push.
