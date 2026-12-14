# DEC-CATALOGO-366 — Preparo nos cards operacionais

Fonte: aprovação dos oito pontos nesta conversa, registrada em DEC-CATALOGO-366-fonte.md. Cópias, hashes, relatórios e capturas em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa366`.

1. Botão compartilhado no rodapé dos cards operacionais, preservando valor, Grade/Lista e expansão.
2. Montagem no card de Delivery/Cardápio (também usado em Todos), na lista presencial (Balcão, Mesas e pedidos elegíveis de PDV) e nas comandas de mesa. Fora da etapa de preparo, sem itens autorizados ou em acesso público não há ação disponível.
3. Consulta e mutation revalidam sessão, unidade, leitura do pedido, papel/função e posto. Não há uso do parâmetro de bypass `coordinator`. Na Filial, preserva-se a regra existente por setor. Nenhuma alteração de usuários ou permissões reais.
4. Quem tem acesso a todos os itens pendentes vê Concluir preparo; quem só tem acesso parcial vê Concluir meus itens. A mutation atua apenas nos itens elegíveis do usuário e preserva os outros postos.
5. Itens de catálogo ainda pendentes mostram Iniciar preparo; conclusão ocorre depois. No presencial, o encaminhamento já inicia a produção conforme a regra existente. Fingerprint do contexto/itens impede replay de início virar conclusão, bem como salvar sobre edição concorrente. Todas as escritas da ação compartilham uma transação.
6. Conclusão reutiliza `advancePreparationItem` e `completePresencialItem`, incluindo suas validações, horários e eventos. Prontos somente após todos os itens necessários. Conferência/cestinha e financeiro não são antecipados ou alterados pelo atalho.
7. Feedback usa o provider canônico central: verde no sucesso, vermelho no erro, com tema e escala herdados. O grid mantém o emissor enquanto o card sai da fila; resultados de outra sessão são descartados. Bloqueio de toque duplicado e mensagens de revisão/erro preservam a operação.
8. Validação de dia/noite, Grade/Lista, expansão e fonte ampliada em fixture isolada com componentes reais e transporte fictício. Sem navegar no preview ERP anteriormente negado e sem concluir pedidos reais.

Decisões usadas: DEC-CATALOGO-366 (escopo atual); DEC-CATALOGO-365, 364, 342, 363, 362, 361, 360, 359, 358, 357, 356, 354, 343 e 338 (preservação das decisões e autorizações anteriores).

Validações concluídas:

- Interface: 111/111 testes aprovados em seis arquivos, incluindo filas de catálogo/presencial/mesas, formato canônico e feedback. Testes do novo controle cobrem ausência de autorização, início/conclusão, escopo, toque duplicado, erro concorrente, saída do card e troca de sessão.
- Backend: 71/71 testes aprovados em cinco arquivos, incluindo os novos cenários de acesso parcial/total, início antes de conclusão, replay, edição concorrente, revogação de posto, sessão/unidade, Filial e modalidades Delivery/mesa/retirada. Os testes verificam também eventos existentes e preservação de conferência/financeiro. Total: 182/182.
- Tipos frontend/backend, ESLint, Prettier, build e `npm run guard:all` aprovados. O aviso de bundle grande já existente permanece, sem nova falha de build.
- 30 cenários visuais com componentes reais em fixture isolada: 320, 390, 736 e 1280 px; dia/noite; Grade/Lista; expansão; fonte ampliada e feedback verde/vermelho. Sem erro JavaScript ou transbordamento horizontal. Ações com altura de pelo menos 44 px. Evidência em `qa366/visual-proof.json` e PNGs adjacentes. Transporte fictício; nenhuma operação em pedido real.
- Auditoria: somente arquivos permitidos alterados contra a linha de base; nenhum arquivo protegido alterado, nenhum staging; HEAD e branch preservados.
- Ativação somente local em `http://127.0.0.1:3210`, com exportações completas incluindo arquivos antes/depois na pasta `qa334` previamente autorizada. Dry-run sem exclusão de índices; codegen desativado; schema, gerados e configurações preservados.
- Comparação dos dados: 819 registros antes e 819 depois; nenhuma tabela de negócio alterada e nenhuma tabela de schema adicionada. Evidência em `qa366/data-preservation-proof.json`.
- Página e módulos alterados do frontend em `http://127.0.0.1:5173` retornaram 200. A consulta nova está registrada, valida os argumentos e rejeita sessão fictícia; verificação somente de leitura, sem chamar a mutation em pedido real. Evidência em `qa366/endpoint-proof.json`.

O preview autenticado não foi operado por automação; a conferência real no celular permanece disponível ao usuário. A ação não cria uma fila nova nem altera a classificação das filas existentes.

Sem staging, commit, push ou publicação HTTPS. Alterações anteriores preservadas pela linha de base.
