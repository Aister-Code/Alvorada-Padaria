# DEC-CATALOGO-239 — Sessão operacional de 12 horas

## Autorização verificável

Após o checkpoint 238, o usuário pediu: “excelente, proximo passo”. Foi apresentado o próximo checkpoint de contexto autenticado dos colaboradores antes da edição rural gerencial, incluindo proteção das ações de cadastro e senhas.

A pergunta de validade apresentou 12, 8 ou 24 horas, sem renovação automática. A recomendação explícita foi **12 horas**. O usuário pediu explicação sobre sessões e se sair e retornar renova o prazo. Foi explicado: novo login inicia outra sessão de 12 horas; fechar aba ou minimizar não renova; Sair, inativação ou perda de permissão bloqueiam novas ações; registros salvos permanecem. O usuário então autorizou: **“perfeito, aprovado, pode continuar”**.

Fonte complementar aprovada: `Fechamento-Etapa-3-Acessos-e-Permissoes.md:64-72`, contexto legítimo no servidor, revalidação de atividade/perfil/unidades, validade e revogação. A aprovação da matriz consta nas decisões 228/229. A DEC-CATALOGO-235 rege a condição rural, mas sua interface é o subcheckpoint seguinte.

## Recorte 5.2D1 autorizado

1. Login existente valida o PIN no servidor e abre sessão por credencial aleatória, guardando apenas digest no backend. Validade fixa de 12 horas pelo relógio do servidor; leitura, ação e recarregamento não prorrogam. Novo login gera outra credencial.
2. Restaurar somente sessão validada; informações locais de ID/perfil/unidade não autenticam. Sessões locais antigas exigem novo login. Sair aguarda revogação confirmada; falha mantém vínculo e reutiliza erro existente. Expiração, troca de permissão/PIN ou inativação impedem novas ações e não apagam registros.
3. Proteger consulta/alteração de operadores e aprovação/recusa de redefinição de PIN por sessão legítima de gerente e unidade autorizada. Administração pelo provedor continua exigindo superadmin autenticado, sem virar gerente operacional. PIN/hash e credenciais não aparecem nas respostas de listagem, auditoria ou mensagens de criação.
4. Bootstrap de operadores de demonstração passa a função interna; não criar ou alterar contas reais nesta tarefa. PIN e dados de usuários existentes são preservados. Não transformar o PIN armazenado no navegador em sessão.
5. Registrar autoria, perfil/contexto, unidade, ação, alvo, antes/depois aplicáveis e horário do servidor sem segredos. Atualizações de dados e eventos são atômicas.
6. Reutilizar UI/copy/controladores existentes; nenhuma nova seleção de modo/unidade ou edição rural é ativada neste recorte. Os módulos legados de vendas/caixa/delivery ficam preservados e sua futura integração não é alegada como concluída.

## Evidência de necessidade

- `src/App.tsx`: restauração por JSON local sem consulta de sessão no servidor.
- `convex/auth/operators.ts`: login valida PIN mas não emite sessão; bootstrap público chamado pelo login.
- `convex/operators/manage.ts`: ações verificavam ID informado; listagens devolviam documento completo com PIN/hash.
- `convex/auth/pinReset.ts`: listagem e aprovação/recusa sem contexto autenticado; listagem incluía novo PIN/hash.
- `convex/admin/index.ts`: superadmin já validado pelo provedor, manter essa separação.

## Preservação e validação

Detalhe técnico para cumprir o vencimento aprovado: agendar uma mudança durável da sessão no prazo, além de verificar o relógio nas ações. Consultas reativas não se atualizam só pela passagem do tempo; a mudança de tabela invalida telas/cache. Fontes primárias: [boas práticas do Convex](https://docs.convex.dev/understanding/best-practices#dont-use-datenow-in-queries) e [Scheduler.runAt](https://docs.convex.dev/api/interfaces/server.Scheduler#runat). Expiração é função interna, idempotente, preserva histórico e registra evento sem segredos; não altera a política de 12 horas nem renova sessões.

Antes das edições: `%TEMP%/alvorada-auth239-before.json`, hashes de 1.235 arquivos existentes, 1.208 protegidos, textos anteriores dos permitidos, configurações ignoradas e Git. Contrato de 27 arquivos e baseline capturada pelos helpers oficiais antes de alterar código/fontes. Os 14 artefatos do checkpoint 238 foram conferidos.

Executar testes em banco isolado de login, expiração, restauração, revogação, falsificação, limites de unidade/perfil, redefinição de PIN e filtragem de respostas; testes de cliente/login; TypeScript/build, lint pertinente e `npm run guard:all`. Conferir hashes protegidos e configurações antes/depois. Ativar apenas no backend anônimo local do preview se as verificações passarem, sem manipular usuários/clientes reais, pedidos, pagamentos ou vendas. Nenhum staging, commit ou push Git autorizado.

Próximo checkpoint após esta base: edição rural gerencial auditável, com controles/copy próprios revisados, seguida de cotação/sacola/solicitação. Enviar pedido permanece desabilitado.

## Resultado do checkpoint

Base 5.2D1 implementada e ativada apenas no preview anônimo local; não houve criação/alteração de usuário real, cliente, pedido, venda ou recebimento. Novo login é necessário para substituir a antiga identidade local por sessão válida. Troca de colaborador entre abas conserva o isolamento da navegação; não herda a área aberta anteriormente.

A expiração automática registra autoria de sistema; ações realizadas pelos colaboradores registram o próprio autor. A conferência final de hashes utilizou inicialmente uma referência de pacote incompatível; a referência foi corrigida e os 47 hashes do pacote final foram confirmados no backend local.

Validações: 44 testes da autenticação e 210 regressões; build, TypeScript, lint e guards; hashes de 1.208 arquivos protegidos e configurações, classes visuais de sete telas e 28 tabelas anteriores. O registro de operadores ganhou somente versão de acesso opcional; sessões/eventos são tabelas separadas. Pacote publicado conferido por 47 hashes e consultas sem autenticação por loopback/LAN. Corpos de 27 módulos anteriores preservados; alterações intencionais em quatro módulos administrativos, com imports/chunks reorganizados pelo empacotador. Source maps completos não estavam disponíveis no debug; não alegar comparação de seus inputs. Nenhuma integração financeira legada ou interface rural concluída por este checkpoint.

Evidência final `%TEMP%/alvorada-auth239-proof.json`. O próximo passo é 5.2D2, edição rural gerencial, preservando a taxa de pedidos já recebidos. Sem staging, commit ou push Git.
