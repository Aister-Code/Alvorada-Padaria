# Login geral — correção isolada da rolagem no mobile

Data: 21/10/2026. Decisões: DEC-CATALOGO-425, com preservação das DEC-CATALOGO-399, 400 e 401. Fonte humana e screenshot em DEC-CATALOGO-425-fonte.md. Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa425.

## Resultado

O foco inicial existente passa a usar preventScroll. A área interna do login desativa ancoragem automática e recupera o início quando uma rolagem posterior ao foco/resize esconder a marca, desde que marca e campo caibam juntos. Toque, roda e teclas de navegação conservam a rolagem intencional. Mudar de campo permite recompor o conjunto; áreas menores continuam usando getCheckoutFieldScrollTop e acesso por rolagem. Listeners são removidos ao fechar, suspender para recuperação ou desmontar.

Toda a marcação visual da página, incluindo AlvoradaLogo, dimensões, cores, alternância de modo e top -32 px sem teclado, permanece igual. A única alteração em page.tsx é preventScroll no foco inicial; handlers e validações de login/recuperação não foram alterados. Não houve alteração dos componentes compartilhados, backend, dados, credenciais, demais telas ou configurações globais.

## Verificação

- Reprodução automatizada antes da correção: os dois novos casos falharam; o caso de rolagem tardia manteve scrollTop 150 e ocultou a marca. As sete regressões de viewport existentes passaram. Prova: tests-before.log.
- Após a correção: **21 testes aprovados**, 12 existentes da página e 9 de viewport. Incluem rolagem automática tardia, toque/roda/teclas, troca de campo, dimensões insuficientes, foco/valor, fechamento, fallback, rotação, zoom e suspensão de recuperação. Prova: tests-final.log.
- ESLint dos arquivos de produto/teste e da prévia isolada aprovado. Prova: lint.log.
- A prévia .codex/qa/425-mobile.html renderiza LoginPage e componentes reais com credenciais vazias em dois quadros móveis; não autentica nem executa recuperação. Redução de viewport reproduz o espaço do teclado, sem alegar teste de teclado físico. As preferências reais de tema não são usadas para alternar os quadros.
- Build TypeScript/Vite aprovado, mantendo os avisos anteriores de anotação da dependência Zod e tamanho do bundle. Prova: build.log. Prettier aprovado: prettier.log.
- npm run guard:all aprovado integralmente, incluindo baseline, decisões/fontes ativas, copy, escopo, protegidos, staging e componentes canônicos. Prova: guard.log.
- Prévia real em quadros de 360 px: abertura de 800 para 470 px, foco na senha vazia e reprodução do deslocamento automático nos dois temas. Marca completa, campos, Entrar e recuperação permanecem visíveis; foco mantido e nenhuma credencial enviada. Prova: login-teclado-dia-noite.png. A limitação de espaço, pan e demais cenários também estão cobertos nos testes de viewport; não houve teste em aparelho físico.
- scope-proof.json: nenhum arquivo fora do escopo ou protegido mudou; HEAD e branch iguais ao início e staging vazio.

## Preservação

task-start.json foi capturado antes de trocar o contrato e antes de qualquer edição de produto. Contrato, baseline e fontes de login anteriores foram preservados. Comparação final cobre arquivos autorizados/protegidos, HEAD, branch e staging; sem staging, commit, push ou publicação. O servidor do preview local foi reiniciado após constatar conexão recusada, mantendo as configurações existentes.
