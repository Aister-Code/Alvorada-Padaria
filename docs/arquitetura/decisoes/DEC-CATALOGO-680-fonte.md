# DEC-CATALOGO-680 — Login local da RondônIA Apps com e-mail e PIN

Aprovação explícita na conversa para configurar o e-mail pessoal indicado pelo titular como primeiro acesso, com troca posterior pelo painel. A autorização inclui atualizar o contrato e usar a rota administrativa separada no mesmo HTTPS local do Redmi.

- Referência visual `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/rondonia-apps-login-e-administracao.html`. No fluxo inicial, o segundo fator do protótipo dá lugar ao PIN de quatro dígitos pedido pelo titular.
- A primeira ativação exige código de uso único fornecido no computador do titular. O PIN é escolhido na tela. Usar o verificador com sal conforme DEC-CATALOGO-285, limite de tentativas e credencial de sessão exclusiva da administração. A rota local usa a proteção de rede descrita em `docs/padroes/HttpsLocal.md`.
- Sistemas, Acessos e Histórico usam o ERP Alvorada como primeiro sistema. Os vínculos por unidade e a redefinição de PIN produzem registros administrativos. Gestão apresenta as áreas que serão tratadas no sistema próprio da empresa.
- Esta decisão substitui a autenticação por provedor da DEC-CATALOGO-679 durante a fase local. As rotas e regras operacionais dos usuários da Alvorada seguem seu fluxo atual.
