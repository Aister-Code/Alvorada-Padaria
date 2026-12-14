# Login geral — marca visível com teclado

Data: 20/10/2026. Decisão usada: **DEC-CATALOGO-401**, com pedido humano e captura em [DEC-CATALOGO-401-fonte.md](DEC-CATALOGO-401-fonte.md). Evidências locais preservadas em C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa401.

## Resultado

Somente o login geral recebe uma área de rolagem que acompanha a altura e o deslocamento do viewport visual durante o uso do teclado. O formulário começa com margem de 12 px, mantendo logo oficial e campo de senha juntos quando couberem. Em alturas insuficientes, a função canônica getCheckoutFieldScrollTop revela o campo em foco; a rolagem manual continua disponível para a marca, Entrar e recuperação.

Não há redução de marca, fontes, controles ou intervalos. A utilidade canônica scrollbar-hide evita que a barra de rolagem desloque o conjunto horizontalmente. A assinatura inferior fica oculta enquanto o teclado ocupa a tela, evitando sobreposição em navegadores que redimensionam a janela. O botão de modo permanece acessível.

Ao fechar o teclado, o formulário restaura seu top de -32 px e sua posição anterior. Barra do navegador e zoom por gesto não são tratados como teclado. O ajuste é suspenso durante Redefinir PIN; o OperationalDialog mantém a gestão do próprio viewport e do foco. A altura sem teclado é preservada durante essa suspensão para permitir a retomada também no fallback sem VisualViewport.

## Validações

- **19 testes aprovados**: 12 regressões existentes do login e 7 casos de teclado. Cobertura de abertura e pan, marca e senha simultâneas, área insuficiente, rolagem manual, troca de campo, fechamento, zoom, barra do navegador, outros campos, suspensão/retomada, fallback sem VisualViewport, rotação e remoção de listeners/frames. Nenhum teste existente, timeout ou asserção anterior foi alterado. Prova final: qa401/tests-final.log.
- **Build aprovado**, incluindo TypeScript e Vite. Permanecem os avisos anteriores da dependência Zod e do tamanho do bundle, sem alterar configuração para ocultá-los. Prova final: qa401/build-final.log.
- ESLint dos três arquivos de produto/teste sem erros ou avisos; Prettier aprovado.
- Comparação de geometria real em **360×800, 320×640 e 1280×900** com a evidência da DEC-CATALOGO-400: posições e dimensões de formulário, logo, usuário, senha, Entrar, recuperação, modo e rodapé exatamente iguais com teclado fechado. Sem overflow horizontal. Prova: qa401/geometry-proof.json e idle-viewports.json.
- Prévia real local com redução de **360×800 para 360×375**, mantendo a senha em foco: área rolável entre y=12 e y=363; logo completa entre y=12 e y=170,14; senha entre y=298,14 e y=342,14. Mesma geometria nos dois temas. Provas: qa401/keyboard-viewports.json, login-teclado-dia.png e login-teclado-noite.png.
- Rolagem manual de 79 px alcançou Entrar e Esqueci a senha. Recuperação abriu no diálogo canônico entre y=10 e y=365; o formulário principal retornou a position static e top -32 px durante o diálogo. Fechamento e retorno ao viewport normal restauraram a geometria aprovada.
- Validação em navegador com área móvel reduzida e testes automatizados de VisualViewport. **Sem alegar teste do teclado físico do celular**; a captura enviada pelo usuário é a evidência do problema original. Nenhuma credencial real preenchida, autenticação ou solicitação de recuperação executada.
- Fechamento com **npm run guard:all**, saída preservada em qa401/guard.log, e comparação de escopo com o snapshot anterior ao contrato em qa401/scope-proof.json.

## Preservação

Contrato, baseline, registro de decisões, padrão e login anteriores foram copiados antes da alteração funcional; a árvore já suja foi registrada em qa401/before.json. A região dos handlers de autenticação e recuperação permanece textualmente igual, assim como a chamada do componente de marca oficial e a classe do Centro visual sem teclado. Prova: qa401/preservation-proof.json.

Arquivos fora de allowed_files devem permanecer idênticos ao snapshot, com HEAD e branch preservados e staging vazio. Nenhuma alteração de backend, dados, permissões, credenciais, preferências de escala, configuração de rede ou dependências. Sem staging, commit, push ou publicação. Comunicação externa continua em espera.
