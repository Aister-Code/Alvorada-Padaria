# DEC-CATALOGO-305 — Login legivel e recuperacao no DNA do catalogo

Status: approved_later. Fonte: pedido literal e screenshot do usuario nesta conversa, 08/10/2026.

## Pedido literal

“altere a fonte dessa letra do login geral, ela nao tem boa clareza. utilize as padrao interno do sistema mantendo as caracteristicas e configuracoes para o login geral. padronize a tela do esquci a senha de acordo com o dna que estabelecemos no catalogo.”

Screenshot arquivado: docs/screenshots/login-geral-tipografia-305-original.png

SHA-256: 64837b1f4aaab00509547251c11bd89bcf30ff739647927783c6198e5727a4c5

## Aplicacao delimitada e fontes verificaveis

1. Substituir font-serif (Cormorant Garamond) por font-sans (Poppins e fallbacks ja definidos em src/index.css) no ID do OperatorIdField e no PIN do login. Numerais tabulares para leitura consistente. Manter dimensoes, centralizacao, espacamento, logo, cores, tema, botao Entrar e comportamento do login geral.
2. Esqueci a senha continua abrindo Redefinir PIN com Usuario, Novo PIN, Confirmar PIN e Solicitar. Reutilizar OperationalDialog, OperationalReadingSurface, CatalogChoicePrimitives, Input e Button existentes. Superficie neutra clara/noite, titulo e leitura canonicos, rotulos legiveis, fechamento/foco/rolagem responsivos do dialogo existente. Sem criar variante local de cabecalho, marcador ou dialogo. DEC-214 estabelece titulo compacto e leitura; DEC-263 estabelece o dialogo operacional nas telas internas.
3. Preservar handlers de autenticacao, ID numerico de tres posicoes, PIN numerico de quatro posicoes, consulta do nome, foco automatico, mostrar/ocultar, limpeza apos erro, igualdade da confirmacao e aprovacao real do gerente. DEC-285/286 permanecem vigentes para sessao, autorizacao e limite de tentativas. Nenhuma alteracao de backend, PIN, usuario, sessao ou configuracao. Rotulos acessiveis mantem a copy ja existente.
4. Atualizar o padrao LoginGeral somente com a tipografia e o componente de recuperacao atuais. Tela principal conserva suas caracteristicas existentes; a substituicao visual do painel antigo aplica-se somente a recuperacao, conforme pedido atual.

## Preservacao e verificacao prevista

Linha de base completa capturada antes de editar em C:/Users/aiste/AppData/Local/Temp/alvorada-305-before/initial-baseline.json. Somente oito caminhos autorizados. Validar testes existentes do login e componentes canonicos pertinentes, lint, TypeScript/build e npm run guard:all. Conferir a tela em largura estreita e ampla, claro/noite, foco e fechamento. QA com componente real e dados ficticios em servidor temporario, sem enviar login/redefinicao ao banco ou mudar credenciais. Guardar screenshots finais e comparar todos os arquivos fora de escopo. Sem staging, commit, push ou publicacao.

## Resultado verificado

ID e PIN do login exibem Poppins, 20 px, conservando espacamentos de 3,6 px e 4,4 px respectivamente e o bloco de ID de 56 px quando o nome esta presente. Numerais tabulares aplicados. Novo painel usa OperationalDialog, escala de leitura canonica, Input e Button; as regras do formulario permanecem identicas. Comparacao AST comprovou preservacao de todos os estados e handlers anteriores ao retorno JSX, alem dos callbacks de filtro numerico e teclado do LoginPage e OperatorIdField.

Validacoes aprovadas: 11 testes existentes do login; ESLint estrito dos dois arquivos; TypeScript (tsc -b); build Vite para diretorio temporario; npm run guard:all. Build manteve avisos de anotacoes de dependencia e tamanho do bundle, sem erro de compilacao.

QA com componentes reais e consultas ficticias, mutacoes desabilitadas: 360 x 780 claro/noite, 1280 x 800 e 320 x 420. Sem transbordamento horizontal nos tamanhos estreitos; em altura baixa, o corpo rola, a confirmacao recebe foco e o botao de 44 px permanece visivel. Confirmacao diferente desabilita Solicitar, igualdade habilita, mostrar/ocultar funciona, Enter avanca para confirmacao e Escape devolve foco ao link Esqueci a senha. Nenhum login ou pedido de redefinicao enviado, nenhum PIN ou configuracao de usuario alterado. Previa e aba temporarias encerradas, viewport restaurado e quatro abas do usuario preservadas.

Capturas reais da previa isolada: C:/Users/aiste/AppData/Local/Temp/alvorada-305-login-claro.png; alvorada-305-recuperacao-claro.png; alvorada-305-recuperacao-escuro.png; alvorada-305-recuperacao-320x420.png; alvorada-305-recuperacao-desktop.png. A previa com next-themes registrou uma mensagem React sobre renderizacao de script durante montagem do provedor de tema; nao foi alegada ausencia absoluta de mensagens de console.

Auditoria: 1806 arquivos fora de escopo preservados por SHA-256, incluindo catalogo, backend, configuracoes e variaveis locais. HEAD/branch preservados e staging vazio. Evidencias locais em C:/Users/aiste/AppData/Local/Temp/alvorada-305-before/behavior-preservation.json, visual-verification.json e filesystem-preservation.json. Nenhum commit, push ou publicacao.
