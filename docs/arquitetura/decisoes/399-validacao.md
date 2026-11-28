# Login geral: somente alternância direta de modo

Data: 20/10/2026. Decisão usada: **DEC-CATALOGO-399**, com fonte em [DEC-CATALOGO-399-fonte.md](DEC-CATALOGO-399-fonte.md).

## Resultado

Somente o controle superior direito do login geral foi alterado: o menu de três linhas/Aparência e zoom deu lugar ao botão de alternância direta do tema. Lua no modo claro e sol no modo noite, usando os ícones existentes e Button canônico, com área de toque de 44 px e identificação acessível Alternar tema. Posição, marca, campos, cores e ações do login foram conservados.

OperationalAppearanceMenu, AppearanceControls e seus consumidores das outras telas não foram editados. Preferências de escala, autenticação, PIN, recuperação, gerência e permissões permanecem com os contratos anteriores. Comunicação externa em espera; nenhuma alteração de backend, configuração, dependências ou dados reais.

## Validações executadas

- **16 testes aprovados, zero falhas, em três arquivos existentes:** login, OperationalAppearanceMenu e OperatorAppearanceProvider. Preservados os casos de sessão, recusa, rate limit, duplo envio, resposta atrasada, preferência e cabeçalhos operacionais. Relatórios em qa399/tests.json e tests.log, fora do repositório.
- Prettier do TSX alterado e ESLint com zero avisos aprovados.
- npm run build concluído com sucesso, incluindo TypeScript e Vite. Permanecem os avisos já existentes de anotações da dependência Zod e tamanho do bundle; não foram alteradas configurações para ocultá-los. Prova: qa399/build.log.
- Prévia real em http://padaria.local:5173, viewport **360 × 800**, em dia e noite: o acesso deixou de ser popup e passou a ser botão Alternar tema; clique mudou diretamente o fundo, a marca e o ícone; Enter retornou ao tema inicial com foco visível. Nenhum menu ou controle de zoom foi aberto. Usuário, senha, mostrar senha, Entrar e Esqueci a senha continuam presentes.
- Screenshots em qa399: login-antes.png, login-dia.png, login-noite.png e login-teclado.png. A validação foi feita em navegador com viewport móvel, sem alegar novo teste no celular físico. Não foram preenchidas credenciais nem executado login ou recuperação reais. A viewport original foi restaurada e a aba de teste foi encerrada.
- O fechamento executa npm run guard:all, com saída preservada em qa399/guard.log; a prova final de hashes e escopo fica em qa399/scope-proof.json.

## Preservação da linha de base

A árvore já suja foi registrada antes da mudança, com cópias do contrato, baseline, registro de decisões, login e padrão anteriores em qa399. A comparação usa também o snapshot anterior ao bootstrap do contrato. Nenhum arquivo fora do allowed_files deve mudar, HEAD e branch devem permanecer iguais e staging deve ficar vazio. A comparação reversa do patch do login verifica que todo o conteúdo fora do controle de tema e seus imports/estado continua idêntico ao arquivo anterior, normalizando apenas finais de linha.

O Vite existente entregou a mudança por atualização local; não houve redeploy do backend, staging, commit, push ou publicação externa. Para visualizar no celular, recarregar o login em padaria.local:5173.
