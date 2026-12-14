# DEC-CATALOGO-667 — Visibilidade e validação no modal Redefinir PIN do operador

Aprovada na conversa em 24/11/2026. Após pedir o olho no padrão do login e a verificação de Salvar PIN, o usuário autorizou a implementação com “ótimo, implemente”.

- Evidência do modal administrativo, `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-9f539da2-63f9-4b0b-b0a5-4d6cbd57d05f.jpg`. Os dois campos estão preenchidos com seis posições e Salvar PIN está inativo.
- Em Usuários e acessos, usar o controle de visualização à direita nos dois campos, no padrão de [LoginGeral.md](../../padroes/LoginGeral.md) e de `src/pages/login/page.tsx`. Iniciar ambos vazios e mascarados. Cada botão controla somente seu próprio campo.
- Informar o tamanho aceito, a confirmação incompleta ou a divergência. Habilitar Salvar PIN quando os dois valores coincidirem e tiverem exatamente quatro ou oito dígitos, conforme DEC-CATALOGO-388 e `convex/auth/pinFormat.ts`.
- Escopo restrito ao modal administrativo de redefinição. Preservar a mutação e as permissões vigentes de gerenciamento de operadores.
