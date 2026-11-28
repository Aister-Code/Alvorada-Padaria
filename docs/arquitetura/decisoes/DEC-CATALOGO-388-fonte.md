# DEC-CATALOGO-388 — Diagnóstico e usuários fictícios com senha solicitada

Status: approved_later. Data: 19/10/2026.

## Fonte humana

Pedido nesta conversa: “essas 19 falhas anteriores podem afetar o uso do sistema? verifique a causa e me informe o que precisa ser corrigido. obs.: qndo o pedido fica pronto nao seria o momento de escolher o entregador? insira dois entregadores ficticios pra que depois eu altere os nomes qndo for instalar o sistema na padaria. faça isso para todas as funcoes e coloque a senha de 1 a 8.”

Pergunta de esclarecimento: “Para os cadastros fictícios: você quer dois entregadores e um usuário para cada uma das demais funções, todos com a senha 12345678?” Resposta explícita: “Sim: dois entregadores e um por função, senha 12345678”.

## Alcance autorizado e fontes

1. Investigar as 19 falhas das suítes catalog-reception/page.test.tsx (12) e whatsapp/GroupedOperationalOrders.test.tsx (7), reproduzidas antes/depois de DEC387. Diagnóstico e provas temporárias fora do repositório, sem editar fluxos operacionais ou enfraquecer asserções. Informar causa, impacto demonstrado e correções necessárias.
2. Verificar momento atual de escolha do entregador sem mudar etapas: dispatch.ts:109–111 exige preparo pronto e conferência liberada; DispatchPanel.tsx:746–769 oferece designação quando ready. Distinguir cadastro de entregador de designação a pedido e escala gerencial. Não criar fatos de conferência, saída, escala ou entrega.
3. Criar somente exemplos locais novos na Matriz: um Proprietário (mesma função das variantes gramaticais proprietária/proprietário), Gerente, Caixa, Atendente, Produção, Separação/conferência, Estoque, Financeiro e dois Entregadores. Fontes: auth/rolePermissions.ts:operationalRoles, production/functions.ts:functionRoles e production/contracts.ts:stationNames. Admin/superadmin é perfil técnico reservado, preservado. Não alterar nem redefinir senha de usuários existentes.
4. Nomes com indicação explícita de fictício, códigos não reservados abaixo de 700, editáveis pelo cadastro existente. Somente postos necessários: Produção com os quatro postos de preparo; Separação com seu posto. Demais permissões seguem os perfis atuais; permissões independentes de WhatsApp, compartilhamento e remoção não são acrescentadas.
5. Senha dos novos exemplos conforme resposta humana. O login atual exige quatro dígitos em auth/pins.ts:7 e login/page.tsx:128,261,306; portanto aceitar também exatamente oito dígitos é necessário para cumprir o pedido. Conservar compatibilidade de quatro dígitos, PBKDF2 com sal individual/600000 iterações, limite de tentativas, sessão/unidade, recuperação e autorizações. Usar validação pura compartilhada de quatro ou oito dígitos no login, cadastro e redefinição elegíveis; copy de tamanho apenas atualizada para refletir esse limite. Nenhuma migração/redefinição automática de senha antiga.
6. Provisionamento por comando interno de administração, invocado explicitamente uma vez no backend local, com auditoria e idempotência; não acrescentar endpoint público nem executar ao abrir o sistema. Nova execução preserva renomeações/senhas posteriores e não duplica os exemplos. Conflito ou provisionamento parcial deve falhar sem alterações parciais.
7. Backup SQLite consistente antes da ativação/local e dos novos cadastros; dry run, testes, build, lint e guard:all. Sem alteração de schema/índices, codegen, staging, commit, push ou publicação externa. Verificar login dos novos exemplos sem registrar dados operacionais reais.

Evidência operacional adicional: activation388/provision-error.log registrou limite local de 1 s para a mutação em lote. As tentativas foram revertidas atomicamente, sem cadastros parciais. O comando privado deve calcular os dez verificadores PBKDF2 fora da mutação e enviá-los ao comando interno, que valida formato/custo e sais individuais antes de gravar. Isso não altera os contratos públicos de login/cadastro/redefinição: continuam recebendo PIN, nunca verificador armazenado.
