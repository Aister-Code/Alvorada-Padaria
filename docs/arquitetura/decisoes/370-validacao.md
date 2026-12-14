# DEC-CATALOGO-370 — Confirmação de salvo em verde

Fonte: [aprovação e escopo](DEC-CATALOGO-370-fonte.md), em 16/10/2026. Decisões anteriores do contrato preservadas, inclusive DEC-CATALOGO-369 e as autorizações de conferência, entrega, produção e financeiro.

## Etapas e elegíveis

1. **Conferente:** Salvar responsável padrão e Salvar responsável deste pedido passam a confirmar explicitamente após a resposta de sucesso. O padrão continua valendo para novos pedidos; a atribuição individual mantém seu comportamento.
2. **Cestinhas:** Registrar cestinhas confirma a gravação; os salvamentos de ocorrência/solução e os registros do controle de cestinha utilizam o mesmo aviso canônico.
3. **Entrega:** Salvar entregador e Salvar problema/solução, assim como os registros já existentes de conferência, saída e entrega, confirmam pelo aviso verde. Mesmos parâmetros, versões, operações, bloqueios e autorizações.
4. **Mesas:** Salvar configuração e demais retornos de gravação do painel usam o aviso canônico. A montagem configurada continua com um único aviso pertencente ao seu chamador.
5. **Produto:** Salvar na linha confirma em verde. Na correção gerencial composta, o chamador conserva a confirmação final, evitando anúncio duplicado ou sucesso antes de concluir sua verificação.
6. **Clientes:** o sucesso existente de Salvar dados do cliente recebe verde pelo Toaster compartilhado.
7. **Empresa:** Salvar dados da empresa mantém sua confirmação, agora verde.
8. **Financeiro e equipamentos:** Salvar conta, Salvar terminal, Salvar correção e Salvar ocorrência financeira recebem o mesmo tom verde nos sucessos existentes.
9. **Canal manual:** Salvar configuração conserva a confirmação e passa a usar verde.
10. **PDV:** Salvar dados do delivery mantém seu retorno existente, agora verde.
11. **Configuração do catálogo:** Salvar atendimento, Salvar entrega, Salvar destaques e Salvar organização mantêm seus retornos, agora verdes.
12. **Comunicações e pendências:** Salvar edição de mensagem administrativa, Salvar e resolver e Salvar em análise recebem o verde no sucesso já existente. A correção composta continua anunciando a conclusão pelo chamador.
13. **Agenda:** Salvar compromisso mantém o retorno existente, agora verde.
14. **Administração de usuários:** salvar edição de operador, PIN e atribuições de produção usa o verde nos avisos existentes. Nenhum usuário, PIN, atribuição ou permissão real foi alterado nesta tarefa.
15. **Já conformes, preservados:** pagamento, endereço/forma de entrega, configuração de item/pedido, cancelamento e divisão da conta mantêm seus avisos verdes ou retorno final do chamador. Rascunhos, inclusão ainda não gravada e solicitações aguardando autorização não receberam aviso falso de alteração efetivada.

## Apresentação e comportamento

- Reutilizados `useCatalogOperationFeedback` e `CheckoutSaveFeedback`, inclusive duração de três segundos, região de status e temas. O Toaster compartilhado recebeu somente o tom de sucesso com a mesma paleta emerald; falha, informação e carregamento preservados.
- Confirmação apenas depois de a promessa de gravação resolver. Falhas não mostram sucesso e mantêm os campos. Aviso anterior do mesmo controle é limpo ao iniciar nova tentativa.
- Sem alteração de endpoints, payloads, versões, chaves de idempotência, regras, autenticação, usuários, schema, índices, ambiente ou backend. Sem operações em pedidos reais durante a validação.

## Validações

- **127 testes aprovados em 9 arquivos**, incluindo confirmação de responsável padrão/por pedido, sucesso em ambos os temas, falha seguida de nova tentativa com a mesma operação, cliques repetidos e permanência das verificações de acesso dos controles existentes.
- Cestinhas, entrega, mesas, produto, divisão de conta e componentes canônicos de feedback cobertos pelas suítes afetadas.
- TypeScript, ESLint e Prettier aprovados.
- Auditoria intermediária: arquivos protegidos e fora do escopo preservados; staging vazio; branch e HEAD originais.
- Build aprovado. Revisão visual isolada: **36 cenários aprovados**, em 320, 390 e 1280 px, dia/noite, fonte ampliada e responsável padrão/por pedido. A paleta computada dos avisos gerais coincidiu com o componente canônico em todos os 12 pares; sem corte horizontal nas cenas verificadas. Confirmação ausente enquanto pendente e depois de falha, uma única requisição fictícia no duplo clique.
- `npm run guard:all`: aprovado; contrato, decisões ativas, linha de base, escopo, arquivos protegidos, staging, fonte e componentes canônicos.
- Preview local: página inicial e os sete módulos alterados responderam HTTP 200. Atualização somente de frontend, sem deploy ou gravação no backend.

Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa370`. Testes e cenários usam dados e transporte fictícios; não foi feita navegação automatizada no ERP real.
