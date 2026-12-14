# DEC-CATALOGO-306 — Proporcao dos numerais e preenchimento neutro

Status: approved_later. Fonte: pedido literal e screenshot do usuario nesta conversa, 08/10/2026.

## Pedido literal

“os numeros ficaram desproporcionais e tem esse fundo azul, nao esta numa versao premium”

Screenshot arquivado: docs/screenshots/login-geral-proporcao-306-original.png

SHA-256: 9141ae335479ee6f9802513f7f0ce3daf82d899cf8ec0345d297f22c50190ff5

## Evidencia local e aplicacao delimitada

1. Inspecao somente de leitura na aba existente 38, http://127.0.0.1:5173/: os dois inputs correspondem a :autofill, fundo computado rgb(232, 240, 254), sem selecao de texto. ID usa 20 px/3,6 px de espacamento e PIN 20 px/4,4 px. Nenhum valor de senha foi lido ou alterado. O fundo azul e imposto pelo preenchimento automatico do navegador.
2. Usar a escala text-base de 16 px do Input interno (src/components/ui/input.tsx), Poppins e numerais tabulares ja aprovados na DEC-305. Reduzir tracking para 0,08 em e manter peso normal. Aplicar a ID, PIN e novos PINs do painel canonico para consistencia. Esta correcao substitui somente tamanho/espacamento de 20 px preservados pela DEC-305.
3. Declarar classe compartilhada login-credential-input somente nos campos de credenciais de LoginPage e OperatorIdField. Quando :autofill ou :-webkit-autofill estiver ativo, cobrir a pintura azul com sombra interna da superficie existente --rvl-plan-1 e manter texto/cursor --rvl-text. Esses tokens ja correspondem a branco no dia e #151513 na noite (src/index.css). Sem mudar selecao de texto, configuracoes do navegador, autofill funcional ou demais inputs do sistema.
4. Preservar altura 44 px, layout ID/nome, marca, botoes, foco, temas, autenticacao e regras de redefinicao. Recuperacao continua em OperationalDialog conforme DEC-305/263/214; sem novos componentes ou variantes visuais de dialogo.

## Preservacao e verificacao prevista

Linha de base completa anterior a alteracoes em C:/Users/aiste/AppData/Local/Temp/alvorada-306-before/initial-baseline.json. Nove caminhos autorizados. Conferir autofill ativo na aba existente sem interagir com suas credenciais; QA adicional com componentes reais e consultas ficticias, mutacoes desabilitadas, claro/noite e viewport estreito. Executar testes existentes, lint, TypeScript/build, npm run guard:all e comparacao de handlers e arquivos fora de escopo. Nenhum staging, commit, push ou publicacao.

## Resultado verificado

ID, PIN e campos de recuperacao usam Poppins, 16 px, peso 400, numerais tabulares e 1,28 px de espacamento. Altura dos campos, layout ID/nome e OperationalDialog preservados. A regra de autofill cobre somente a pintura azul do navegador, acompanhando os tokens de tema e conservando as sombras de foco canonicas.

Autofill real verificado por leitura na aba existente 38 antes e depois: ambos os campos continuam :autofill, agora com sombra interna branca e texto rgb(31, 31, 26), 16 px/1,28 px. A captura visual confirmou ausencia do fundo azul. Nenhuma senha foi lida ou alterada e nenhuma interacao foi feita nesses campos reais.

QA adicional em previa isolada com componentes reais, operador e PIN ficticios e mutacoes desabilitadas: 360 x 780 claro/noite sem transbordamento horizontal; campos de recuperacao tambem em 16 px/1,28 px no desktop 1280 x 800. Mostrar/ocultar funcionou e confirmacao igual habilitou Solicitar. Nenhum login ou redefinicao foi enviado. Previa encerrada, viewport restaurado e quatro abas do usuario preservadas. Capturas: C:/Users/aiste/AppData/Local/Temp/alvorada-306-login-claro.png, alvorada-306-login-escuro.png, alvorada-306-recuperacao-claro.png e alvorada-306-recuperacao-escuro.png.

Validacoes aprovadas: 11 testes existentes do login; ESLint estrito; TypeScript (tsc -b); build Vite com a regra CSS final; npm run guard:all. Build manteve avisos existentes de anotacoes de dependencia e tamanho do bundle, sem erro. Comparacao AST comprovou preservacao dos estados, handlers, filtros numericos e callbacks de teclado de LoginPage e OperatorIdField.

Auditoria SHA-256: 1807 arquivos fora de escopo preservados, sem arquivos inesperados, incluindo catalogo, backend e configuracoes locais. HEAD/branch preservados e staging vazio. Evidencias em C:/Users/aiste/AppData/Local/Temp/alvorada-306-before/behavior-preservation.json, visual-verification.json, filesystem-preservation.json e diffs delimitados da tarefa. Decisoes utilizadas: DEC-CATALOGO-306, DEC-CATALOGO-305, DEC-CATALOGO-214 e DEC-CATALOGO-263. Nenhum commit, push ou publicacao.
