# DEC-CATALOGO-679 — Conta administrativa da RondônIA Apps no ERP Alvorada

Aprovação explícita na conversa para configurar o acesso administrativo, vinculá-lo ao e-mail da RondônIA Apps indicado pelo proprietário e atualizar o contrato. O proprietário informou que a empresa ainda não tem um provedor de login. O futuro sistema de vendas e recebimentos da RondônIA Apps terá escopo próprio.

- O painel atual está na rota `/admin`, registrada em `src/App.tsx`. A identidade usa o provedor declarado em `convex/auth.config.ts` e `src/components/providers/auth.tsx`. Uma consulta em leitura ao Convex local confirmou que a tabela `users` não tem contas cadastradas.
- A ativação depende do endereço institucional indicado pelo proprietário, da configuração do provedor e da autenticação dessa identidade. O vínculo da permissão de superadministrador usa a identidade emitida pelo provedor. Preservar a exigência de autorização no servidor em `convex/auth/sessionUtils.ts` e as regras das DEC-CATALOGO-239 e DEC-CATALOGO-285.
- A verificação da ativação deve abrir o painel com a conta institucional e confirmar a autorização das funções administrativas. O acesso local utiliza o HTTPS descrito em `docs/padroes/HttpsLocal.md`.
