# DEC-CATALOGO-329 — identificação no login mobile

Status: approved_later. Fonte: pedido literal, diagnóstico e autorização explícita do usuário nesta conversa em 10/10/2026.

## Pedido e aprovação

“a tela de login nao estah mostrando o nome do usuario apos inserir o id. verifique e explique aqui como vai ajustar pra ficar confrome haviamos feito no dna”

Após os quatro passos apresentados, o usuário respondeu “implemente”. A revisão automática inicialmente bloqueou a criação do identificador no contrato. O usuário posteriormente autorizou de forma explícita: “Autorizo DEC-CATALOGO-329 e a correção descrita”.

Pergunta respondida: “Você autoriza registrar DEC-CATALOGO-329 em .codex/current-task.yaml, atualizar a linha de base e aplicar a correção de conexão do login mobile descrita na proposta, preservando o visual, os usuários e os PINs?”

Proposta verificável, preparada antes da autorização: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa329/proposta-329.md. Patch de conexão: login-conexao-proposta.patch na mesma pasta.

## Evidência e escopo

1. `src/pages/login/page.tsx:55-61` consulta o operador ao completar três dígitos, no login e em Redefinir PIN. `src/components/ui/operator-id-field.tsx:33-34` exibe o nome quando chega a resposta. `convex/venda/operadores.ts:4-13` retorna somente o nome do operador ativo. Não há cache próprio de nomes.
2. A variável pública de conexão configura o endpoint local `http://127.0.0.1:3210`. O diagnóstico verificou zero listeners nas portas 3210/3211. Na aba temporária pelo endereço LAN, preencher 001 avançou para Senha e não exibiu o nome. No celular, o loopback aponta para o próprio celular.
3. Restabelecer apenas o processo do backend já instalado, com a configuração, versão, banco e funções existentes. Sem seed, bootstrap, migração, deploy, alteração de senha ou cadastro. Preservar `.env.local`, configuração local, código Convex e permissões. A execução normal pode atualizar metadados internos e agendas do backend; não criar dados de homologação no banco operacional.
4. No desenvolvimento, e somente se a URL Convex configurada for loopback, usar a origem da página com o prefixo reservado `/__convex`. O Vite encaminha HTTP e WebSocket para a URL local configurada. Conservar o Origin do WebSocket; não adicionar rewriteWsOrigin, CORS permissivo ou novas portas administrativas. URLs externas e produção conservam o destino configurado.
5. A mesma conexão deve atender ao cliente reativo do login e ao cliente HTTP de sua sessão, evitando que a saída continue apontando para o celular. Não alterar handlers, credenciais, expiração, sessões, regras ou o desenho. Demais clientes HTTP comerciais ficam fora deste escopo de autenticação.
6. Preservar integralmente `LoginPage` e `OperatorIdField`: ID de três dígitos, Nome real no mesmo campo, divisória discreta, fonte interna de 16px, superfícies dia/noite, logo, tamanho, reedição, foco, validação e Redefinir PIN. Não modificar o comportamento anterior do temporizador de avanço nesta correção de conexão.

## Verificação e preservação

Capturar contrato anterior, estado sujo, HEAD, branch, arquivos e hashes antes de editar. Evidências em qa329/initial-baseline.json; contrato novo com arquivos de conexão e testes estritamente listados. Não fazer staging, commit, push ou publicar em HTTPS.

Testar resolução de endereço local/externo/produção e limites do prefixo; testar o componente real na transição pendente/resolvido, troca de ID, reedição e inexistente. Executar regressões existentes de login/sessão, lint, TypeScript/build e npm run guard:all. Conferir login e recuperação por loopback e LAN, em mobile dia/noite, sem enviar PIN ou redefinição. Informar limites de verificação física do celular.

Fontes técnicas: https://vite.dev/config/server-options.html#server-proxy; implementação instalada Convex `node_modules/convex/src/browser/sync/client.ts:325-339` e `node_modules/convex/src/browser/http_client.ts`; implementação local de inicialização em `node_modules/convex/src/cli/lib/localDeployment/run.ts:54-116`. Nenhuma dependência será atualizada.
