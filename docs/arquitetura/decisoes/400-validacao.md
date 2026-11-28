# Centro visual do login geral — elevação de 32 px

Data: 20/10/2026. Decisão usada: **DEC-CATALOGO-400**. Aprovação e proposta verificável: [DEC-CATALOGO-400-fonte.md](DEC-CATALOGO-400-fonte.md).

## Resultado

Foi acrescentado apenas `relative -top-[32px]` à classe do motion.form do login geral. Marca, Usuário, Senha, Entrar e Esqueci a senha sobem juntos exatamente 32 px. A posição relativa não interfere na transformação da animação de entrada existente. Não há novo componente, reposicionamento individual, redução de tamanhos ou alteração de espaçamentos.

O botão de modo e o rodapé continuam nas posições anteriores. Recuperação, campos, autenticação, PIN, autorização gerencial, permissões, preferências e demais telas não foram alterados. A atualização está no Vite local, sem redeploy de backend, gravação em dados reais, publicação ou comunicação externa.

## Validação de geometria e aparência

- Comparação DOM real antes/depois em **360×800, 320×640 e 1280×900**: formulário, marca, usuário, senha, Entrar e Esqueci a senha subiram 32 px em todos os casos; alturas, larguras e coordenadas horizontais foram preservadas. O deslocamento uniforme mantém os intervalos internos.
- Computed style do formulário: top de -32px. Botão de modo e rodapé ficaram idênticos aos anteriores. Sem overflow horizontal nos três tamanhos. Provas em qa400/geometry-before.json e geometry-proof.json, fora do repositório.
- Dia e noite na prévia real http://padaria.local:5173: mesma geometria em ambos os temas. Fundos rgb(247,247,244) e rgb(13,13,11), ícones e marca existentes. Prova em qa400/themes-proof.json.
- Capturas: qa400/login-antes.png, login-dia.png e login-noite.png. Tema inicial e viewport restaurados, aba de teste encerrada. Validação em navegador com viewport móvel, sem alegar novo teste no celular físico. Nenhuma credencial preenchida ou autenticação/recuperação real executada.
- Prettier do TSX e documento-fonte e ESLint do arquivo de produto aprovados, sem erros ou avisos.

- **12 testes existentes do login aprovados, zero falhas**, incluindo sessão, credencial, PIN de oito dígitos, recusa, erro de conexão, pausa, duplo envio e respostas atrasadas. Resultado completo em qa400/tests-final.log. Nenhuma asserção, fonte de teste ou timeout foi alterado.
- A primeira execução com reporter JSON terminou sem coletar casos e sem diagnóstico de causa no relatório; foi preservada em qa400/tests-initial.json e não é usada como comprovação funcional. A suíte inteira foi repetida isoladamente com reporter verboso e passou nos 12 casos.
- **npm run build aprovado**, incluindo TypeScript e Vite. Permanecem os avisos anteriores de anotações da dependência Zod e tamanho do bundle, sem modificar configuração para ocultá-los. Prova em qa400/build.log.
- O fechamento executa npm run guard:all com saída em qa400/guard.log.

## Preservação

Snapshot da árvore já suja, contrato, baseline, registro de decisões, padrão e login anteriores e cópia da proposta aprovada foram preservados em qa400 antes da alteração funcional. A prova de escopo compara com o snapshot anterior ao contrato: arquivos fora do escopo vazios, HEAD e branch iguais, staging vazio e onlyFormPositionChanged=true. A reversão somente da classe adicionada retorna o login integralmente ao conteúdo anterior, normalizando finais de linha. Código e configuração fora do allowed_files permanecem idênticos. Sem staging, commit ou push; comunicação externa em espera.
