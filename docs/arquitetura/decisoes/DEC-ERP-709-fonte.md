# DEC-ERP-709 — Administração Técnica RondonIA Apps, Checklist Vivo e revisão obrigatória dos Guias

O usuário aprovou a prévia `dist-ssr/visualize/rondonia-apps-implantacao.html` e confirmou expressamente a DEC-ERP-709 na conversa.

- Manter o PIN técnico restrito ao ambiente local. Em produção, exigir identidade técnica nominal e prova de MFA ou passkey emitida pelo provedor. Os perfis operacionais, inclusive Dono e Gerente, e sessões delegadas não concedem acesso técnico.
- Reunir implantação por etapas, indicadores reais e confirmações manuais vinculadas à unidade, ao ambiente e à revisão do requisito. Os atalhos para o ERP conservam as permissões operacionais.
- Exigir registro verificável de revisão do Checklist e do Guia da Página, Lista Geral e Busca em cada entrega, incluindo justificativa quando o conteúdo não precisar mudar.
- Atualizar os guias de Início, Escala, Colaboradores, Permissões e Turno Sozinho, Clientes, Checkout Público, Catálogo Online e APIs, fluxo operacional do Pix e Minhas entregas.

Fontes: prévia aprovada, `convex/admin/localAccess.ts`, `convex/auth/sessionUtils.ts`, `src/pages/dashboard/_components/OperationalPageGuide.tsx` e `src/pages/dashboard/_components/operationalHelpEntries.ts`.
