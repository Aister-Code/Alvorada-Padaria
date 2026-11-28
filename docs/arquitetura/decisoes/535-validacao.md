# DEC535 — Validação

Implementação da organização aprovada, com funções e permissões existentes. Prévia usa componentes reais com Convex exclusivamente em memória; nenhuma escrita nos dados da loja.

- Testes: navegação de todas as filas de Delivery/Mesas/Balcão/Encomendas, mapa de mesas, seleção horizontal, contadores autorizados sem duplicar conversas, carregamento/zero/limites, submenus e quatro acessos do rodapé, mensagens nativas, perfil e avisos existentes.
- Evidências automatizadas externas: `qa-gerente-535/tests.json`, `tests-rerun.json`, `lint.log`, `types.log` e `guard.log`.
- Conferência visual: prévias mobile e desktop, dia/noite e escalas, contadores separados e menu funcional. Evidências em `qa-gerente-535`.
- Catálogo público, backend, App e demais arquivos protegidos comparados por hash à baseline anterior à implementação. Sem staging, commit ou push.

Limitação conhecida: a verificação global TypeScript acusa 17 erros preexistentes em testes fora do escopo; não apresenta erros novos nos componentes desta tarefa. Resultado final detalhado em `535-auditoria.json`.
