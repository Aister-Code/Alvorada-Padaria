# DEC-CATALOGO-250 — Área própria de recebimento do Catálogo

Status: approved_later. Fonte: conversa local de 2026-10-05, após o checkpoint 6.4.

## Autorização verificável

O usuário pediu: “vamos zerar todas as abas referentes a recebimento de pedidos do catalogo, inclusive precisa ter um icone com o nome de catalogo, creio que podemos substituir algum jah existente. qual vc orienta?” e exigiu “layout e design conforme dna do catalogo jah aprovado”. Pediu listar os elegíveis e alterações antes da execução.

A proposta interpretou zerar como reorganizar a área e retirar demonstrações da navegação do catálogo, preservando pedidos, cadastros e históricos. Foram apresentados estes oito pontos:

1. Substituir Atendimento na barra principal do gerente por Catálogo com livro aberto; Atendimento no menu secundário. Conectar o atual módulo Cardápio da equipe à mesma área interna com nome e ícone uniformes.
2. Tela própria que abre diretamente na fila da Matriz, reutilizando o recebimento implementado, sem filtros ou exemplos de conversas do WhatsApp.
3. Apenas Pedidos e Separação nesta área; Clientes e Agenda nos seus acessos correspondentes; cozinha permanece em Produção.
4. Cards com protocolo, cliente, horário, modalidade, quantidade e total em ordem de chegada. Contador de pendentes baseado em registros reais; mensagem curta na fila vazia.
5. Preservar detalhe, personalizações, destino, preferência de pagamento, totais, Aceitar pedido, autoria/horário e bloqueio de divergência.
6. Ver cardápio abre a página do cliente em outra aba e mantém a sessão do gerente.
7. Cabeçalho, navegação, cards, detalhe, botões, estados vazios e avisos reutilizam componentes e hierarquia canônicos do catálogo. Separação e Produção reutilizadas.
8. Gerente e atendente autorizados na Matriz; validar navegação desktop/mobile, aceite/filas, dados, testes e guards.

Resposta literal: **“excelente, implemente”**.

## Recorte aprovado

Criar uma entrada interna própria Catálogo, substituindo o atalho primário do gerente somente quando possui autorização à Matriz. Manter o acesso legado Atendimento no menu secundário nesse caso; outras unidades continuam com a entrada Atendimento existente. O módulo identificado internamente como cardapio conserva seu identificador, com rótulo Catálogo para equipe autorizada à Matriz; preservar apresentação sem acesso online nas demais unidades.

Não apagar abas/telas/dados legados nem reiniciar pedidos, contadores, clientes, sessões ou históricos. A área nova não monta a tela de conversas e não usa dados demonstrativos. Reutilizar CatalogReceptionPanel, CatalogAcceptance, OrderDetail, OrderHistoryPage, CatalogWorkPanel, CatalogReadingSurface, HeaderSurfaceBackButton e Button; não alterar regras de aceite ou trabalho por item.

O indicador é a quantidade atual de solicitações da Matriz ainda sem aceite, com o mesmo índice/filtro da fila e a mesma autorização real. Não é indicador de mensagem não lida, notificações externas, som ou push. Nenhuma escrita é necessária para contá-lo. Falha/indisponibilidade não gera uma quantidade fictícia. Consultas revalidam sessão, perfil, modo e unidade; o servidor não retorna identidade ou recibo no contador.

Pedidos e Separação são acessos práticos implementados com Button canônico e estado de seleção acessível. Novas ações limitam-se a abrir área/aba, voltar e Ver cardápio. Reutilizar mensagens e controles existentes, incluindo o estado vazio. O catálogo público permanece protegido, sem painel gerencial exposto ao cliente.

Produção, dados/configurações da Filial, autenticação, cadastro, preços, taxas, pagamentos, snapshots, rotas, histórico e operações legadas são preservados. Checkpoint 6.5 do cliente continua pendente; este ajuste de navegação não o conclui.

## Fontes e validações

- Conversa acima e resposta literal de aprovação.
- DEC-CATALOGO-249-fonte.md: setores, modos e componentes operacionais canônicos.
- DEC-CATALOGO-248-fonte.md: aceite, snapshot e revisão.
- src/pages/whatsapp/CatalogReceptionPanel.tsx: fila/detalhe/conferência reaproveitados.
- src/pages/production/CatalogWorkPanel.tsx: separação/produção reaproveitadas.
- src/pages/catalog/_components/OrderTracking.tsx: consultas, privacidade e controles.
- src/pages/dashboard/page.tsx e _lib/modules.ts: atalhos e identificadores anteriores.
- %TEMP%/alvorada-reception250-before.json: estado anterior congelado antes de alterações funcionais.

Validar contagem completa, chegada/aceite, autenticação, revogação, unidade/perfil, ausência de escrita; testar rotas/atalhos/abas/alternância e detalhe real em banco isolado. Executar build, lint e guard:all. Conferir hashes protegidos, configurações, schema, registros e código anterior antes da ativação somente no backend local dos previews. Sem login/pedido/mensagem/pagamento comerciais para validar e sem staging, commit ou push.

## Execução dos oito pontos

1. Gerente autorizado à Matriz: Catálogo com BookOpen no acesso principal e Atendimento no menu secundário. Módulo cardapio da equipe conserva seu identificador, abre a mesma área e mostra Catálogo; apresentação anterior preservada fora desse escopo.
2. CatalogReceptionPage abre diretamente a fila real da Matriz, sem montar o módulo de conversas ou usar demonstrações.
3. Pedidos e Separação usam Button canônico, estado aria-pressed e área de toque de 44 px. CatalogWorkPanel é reutilizado para o setor atendimento; cozinha e demais módulos permanecem intactos.
4. operatorPendingCount é somente leitura e usa a mesma autorização e o mesmo índice/filtro dos pendentes da fila. O atalho principal mostra o total real, sem substituir indisponibilidade por quantidade fictícia. Ordem, cards e estado vazio são reutilizados.
5. Detalhe e CatalogAcceptance permanecem os mesmos: recibo imutável, personalizações, endereço, preferência de pagamento, totais, revisão comercial, autoria e horário. Não foram alteradas regras de aceite ou operações financeiras.
6. Ver cardápio abre /cardapio na mesma origem, em outra aba, com noopener/noreferrer. O estado interno catalogo do ERP não modifica os aliases públicos /catalogo e /cardapio.
7. CatalogReadingSurface, tokens de leitura, HeaderSurfaceBackButton, Button, TrackingBoundary e painéis existentes compõem a área. Cabeçalho/navegação fixos e corpo rolável; inspeção visual em desktop, temas claro/escuro e larguras de 360/320 px sem rolagem horizontal. Aceitar pedido permanece totalmente acessível pela rolagem.
8. Testes novos verificam contador completo, autorização/revogação/expiração, chegada/aceite, navegação, abas, sessão, privacidade, falha, vazio e conferência real em Convex-test isolado. Capturas visuais usam DOM dos componentes reais com dados fictícios; nenhuma operação comercial de teste foi criada no backend dos previews.

Preservação verificada: 1.285 arquivos protegidos, duas configurações locais, schema, HEAD/branch e staging vazio. Declarações anteriores preservadas por comparação AST: 17 em tracking, duas fora de AppRoutes/AppPage e 17 fora de Props/DashboardPage. Planos anteriores mantidos integralmente com acréscimos; registro de decisões anterior preservado. Bundle local mantém os 75 módulos, com 74 corpos equivalentes; somente tracking acrescenta a consulta aprovada. Codegen e bundle de diagnóstico não ativaram o backend.

Evidência de validação inicial: as execuções paralelas da UI atingiram timeout de inicialização; execução com um worker resolveu a inicialização. Um teste novo de aceite aguardava a confirmação cedo demais e passou a esperar explicitamente a conclusão da mutação, sem mudar código de produção. Regressão inicial: 869/872, com três timeouts de cinco segundos no arquivo protegido customerContext.test.tsx; repetição desse arquivo produziu timeouts variáveis, sem falha de asserção. Regressão final usa um worker e --testTimeout=15000 apenas no comando. Nenhum teste anterior ou configuração foi alterado.

## Validação e ativação concluídas

Regressão final: **872 testes aprovados em 52 arquivos**, incluindo 37 novos. TypeScript, build Vite, lint e npm run guard:all aprovados. Permanecem os avisos anteriores de anotações PURE da dependência Zod e tamanho de chunk; configurações não foram alteradas para ocultá-los. Testes anteriores ficaram intactos.

Ativação somente em **http://127.0.0.1:3210**, com os 75 módulos correspondendo aos hashes do bundle conferido. As **47 tabelas e os 502 registros** da linha de base permaneceram integralmente iguais antes/depois da ativação. Nenhuma tabela nova, login operacional, pedido, recebimento, mensagem, exclusão ou reset comercial de teste. HEAD/branch/configurações/protegidos preservados, staging vazio, sem commit/push.

Previews desktop 5173 e LAN 192.168.1.26:5174 retornam os seis módulos envolvidos atualizados, ERP e /cardapio. Query sem credencial válida recusada nas duas origens do backend com UNAUTHENTICATED e sem dados privados. Sessão já existente do gerente conferida pela UI, sem novo login: Catálogo abre Pedidos, alterna Separação e retorna; fila vazia é real. Métricas DOM reais em 1280 e 360 px não apresentam rolagem horizontal. Capturas das fixtures reais cobrem claro/escuro, detalhe e botão de aceite a 320 px. Não equivale a validação física de todos os celulares.

Limitação do instrumento de captura: após override do viewport, a captura do IAB ficou indisponível/branca apesar da árvore e dos retângulos DOM visíveis; nenhuma mudança no produto foi feita para contornar isso. Override removido e tela restaurada. A captura real obtida antes do override e as capturas isoladas válidas são a evidência visual, sem usar as imagens brancas como prova.

Evidências locais em %TEMP%/alvorada-reception250-before.json, preservation.json, final-tests.json, bundle-comparison.json, activation.json, preview-evidence.json e proof.json. Captura real em live-desktop.png; dados fictícios em mobile.png/detail-320.png/dark-full.png com o mesmo prefixo. Servidor e abas temporárias de QA encerrados; abas anteriores preservadas. Próximo checkpoint permanece **6.5 — atualizações em Meus pedidos e continuidade com entrega/retirada**, sem antecipar mensagens, ocorrências ou financeiro.
