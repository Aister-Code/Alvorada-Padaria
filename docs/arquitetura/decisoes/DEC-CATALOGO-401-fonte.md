# DEC-CATALOGO-401 — Logo visível ao digitar a senha no login geral

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “ajuste pra quando inserir a senha a rolagem mostre a logo da empresa, isso fortalece o perfil profissional e premium do sistema.”

Evidência: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-d231ed5e-b9e5-4b54-ae1b-2d6cc54ced65.jpg. Cópia preservada em C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa401/fonte-celular.jpg. A captura mostra o teclado numérico aberto e a parte superior da marca cortada pelo deslocamento da página.

## Aplicação autorizada

- Ajustar apenas a rolagem e o posicionamento do login geral durante a entrada das credenciais com teclado aberto. A área rolável acompanha altura e deslocamento do viewport visual, para manter a marca oficial inteira e a senha visível quando o espaço comportar esse conjunto.
- Conservar a marca oficial, larguras, alturas, tipografia, intervalos e controles existentes nos temas dia e noite. Com teclado fechado, conservar integralmente o Centro visual da DEC-CATALOGO-400, elevado em 32 px, o botão de modo e o rodapé.
- Quando a área for menor que o conjunto marca/campo, permitir rolagem interna e priorizar o campo em foco, sem reduzir a marca nem prender o operador no campo. Manter Entrar e recuperação acessíveis por rolagem. Ocultar somente a assinatura inferior enquanto o teclado ocupa a tela, evitando sobreposição em navegadores que redimensionam a janela.
- Reutilizar a função canônica getCheckoutFieldScrollTop para revelar o campo quando necessário. Não mover a página inteira com scrollIntoView, não forçar foco, não interferir no zoom por gesto e não impedir a rolagem manual. Suspender a adaptação do login enquanto Redefinir PIN estiver aberto; o diálogo operacional mantém seu tratamento canônico.
- Distinguir a redução relevante causada pelo teclado das pequenas alterações da barra do navegador. Acompanhar abertura, pan, redimensionamento, fechamento e rotação; remover listeners e frames ao sair da tela.
- Preservar autenticação, credenciais, validações, confirmações, recuperação e autorização gerencial. Nenhuma alteração de backend, permissões, dados, dependências ou comunicação externa, que continua em espera.

## Validação

Registrar a árvore já suja antes da edição. Testar viewport reduzido e deslocado, troca de campo, espaço insuficiente, fechamento, fallback sem VisualViewport, rotação, zoom e isolamento do diálogo. Executar regressões existentes do login, lint, build e npm run guard:all. Comparar a geometria sem teclado e os temas em navegador local. Não alegar validação no celular físico sem confirmação do usuário. Sem staging, commit ou push.
