# DEC-CATALOGO-400 — Centro visual do login geral elevado em 32 px

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

O usuário informou que o conjunto comunicativo do login geral parecia baixo e pediu uma sugestão pelo Visualize. A proposta manteve marca, campos e ações como um único conjunto e comparou Centro visual, elevado em 32 px, com Atual, sem deslocamento.

Aprovação explícita nesta conversa: “Aprovado, implemente a opção Centro visual apenas no login geral, elevando o conjunto em 32 px, nos modos dia e noite, mantendo tamanhos, espaçamentos, permissões atuais e comunicação externa em espera.”

Proposta aprovada: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/login-centro-visual.html.

SHA-256: 20134d286960354f6e2480c5c60fe9e7f77c61075e44884659855b679b9f7b59. Cópia preservada em qa400/proposta-aprovada.html, fora do repositório.

## Escopo e aplicação

- src/pages/login/page.tsx: o contêiner da página já centraliza o motion.form. Esse formulário reúne AlvoradaLogo, Usuário, Senha, Entrar e Esqueci a senha. Elevar somente essa caixa em 32 px com posicionamento relativo; não deslocar cada elemento separadamente.
- Usar as utilidades existentes de layout no próprio formulário, com top de -32 px. O deslocamento é independente da transformação da animação de entrada, que mantém opacity e y atuais. Não criar componente ou variante visual nova.
- Preservar todos os tamanhos, larguras, alturas, fontes e espaços internos. Marca oficial com 224 px, campos, botão e recuperação mantêm as configurações atuais.
- O botão de modo da DEC-CATALOGO-399 e o rodapé são irmãos do formulário: manter suas posições. Manter modo claro/noite, responsividade existente, login, PIN, recuperação, autorização gerencial, preferências e permissões. Não alterar telas internas, backend, dados, configuração ou dependências.
- A proposta serve apenas como referência do deslocamento aprovado; não copiar campos de demonstração, controles do Visualize, moldura ou altura fixa da proposta para a aplicação.

## Validação e preservação

Capturar baseline antes da edição funcional e preservar contrato, registro de decisões e fonte anteriores. Comparar geometria antes/depois em 360×800, 320×640 e desktop: todos os elementos do conjunto devem subir exatamente 32 px, com dimensões e intervalos iguais; modo e rodapé devem permanecer parados. Verificar os dois temas em preview local, guardar screenshots e não alegar teste físico no celular sem confirmação humana.

Executar regressões existentes do login, lint, build e npm run guard:all. Confirmar por comparação reversa que a única mudança de produto foi a classe do formulário. Sem novos testes que espelhem uma classe de CSS, backend, gravação de dados reais, staging, commit, push ou publicação externa. Comunicação externa permanece em espera.
