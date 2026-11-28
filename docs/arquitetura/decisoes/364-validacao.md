# DEC-CATALOGO-364 — Correção dos cinco testes antigos

Fonte e aprovação: [DEC-CATALOGO-364-fonte.md](DEC-CATALOGO-364-fonte.md), preservando a designação gerencial da DEC-CATALOGO-362 e a projeção interna autorizada da DEC-CATALOGO-342.

## Alterações

Somente `convex/catalog/preparation.test.ts` e os documentos/contrato da tarefa foram alterados. Não houve alteração de código de produção, interface, permissões, usuários reais, dados, configurações ou backend local.

1. Pedido misto para entrega: o cenário cria um gerente fictício e configura o atendente fictício como conferidor padrão, pela API existente, antes do aceite. As verificações de preparo, conferência, cestinhas, autoria, recibo e histórico permanecem.
2. Pedido misto para retirada: reutiliza a mesma preparação autorizada e preserva a verificação específica de disponibilidade para retirada.
3. Pedido sem cozinha para entrega: designação gerencial antes do aceite; valida separação e conferência sem fabricar preparo de cozinha.
4. Pedido sem cozinha para retirada: mesma designação autorizada, sem antecipar a disponibilidade ao cliente.
5. Privacidade: a receita continua sem contato, endereço, valores e informações de outro setor. O resumo operacional usa lista explícita de campos permitidos e valida telefone, método/local de pagamento e total já aprovados. Forma escolhida permanece sem fato de recebimento. Dados sensíveis e recibo completo continuam proibidos no retorno resumido.

A preparação compartilhada é habilitada apenas nos quatro cenários que precisam liberar a conferência. Os demais cenários preservam sua configuração anterior. O perfil do atendente é explicitamente verificado e continua `atendente`.

Acrescentado um caso negativo relevante: um segundo atendente com acesso à Separação, mas sem a designação, não pode assumir a conferência nem alterar o responsável padrão. As duas tentativas são negadas e o banco isolado permanece idêntico.

A checagem de tipos revelou também duas consultas antigas no mesmo arquivo, no teste de cancelamento parcial/total, que acessavam um retorno possivelmente nulo. Foram acrescentadas asserções explícitas de existência antes de consultar o histórico, mantendo as expectativas anteriores. O cenário foi validado novamente após esse ajuste.

## Evidências e validação

Diretório: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa364`.

- `before-source`, `source-before.json` e `worktree-before.json`: conteúdo anterior preservado; linha de base com 1546 entradas preexistentes.
- `focused-tests.json`: os cinco cenários anteriormente reprovados passaram, além do novo cenário negativo; seis aprovados e 29 não selecionados nessa execução.
- `related-tests.json`: 113 testes aprovados em sete arquivos, sem falhas ou casos ignorados: arquivo completo de preparo (35), conferência, produção por posto, atribuições, preparo presencial e interfaces de preparo, incluindo seus cenários dia/noite existentes.
- `nullCheck-tests.json`: cenário de alteração parcial/total validado após as asserções de existência.
- `types-status.json`, `lint-status.json`, `formatCheck-status.json` e `guard-status.json`: verificações finais.
- `source-audit.json`: escopo de arquivos, preservação dos arquivos protegidos, staging vazio, branch e HEAD inalterados.

Todos os usuários e pedidos utilizados são fictícios, em bancos de teste isolados. Nenhuma conexão de teste ao banco real, operação de impressão, envio de mensagens, ativação de backend, staging, commit ou push foi necessária.

## Resultado final

As cinco reprovações históricas da qa363 passaram na execução focada e no conjunto completo. O caso adicional de autorização também passou. A repetição do cenário de cancelamento parcial/total após as asserções de existência passou; não foi contada novamente no total de 113 testes distintos.

Tipagem, lint, formatação e `npm run guard:all` aprovados. A auditoria confirma alterações apenas no teste autorizado e na documentação/contrato, sem arquivos protegidos alterados, staging vazio e branch/HEAD preservados. Decisões utilizadas: DEC-CATALOGO-364, DEC-CATALOGO-362 e DEC-CATALOGO-342, mantendo as demais autorizações do contrato.

Nenhum build, deploy ou reinício do preview foi necessário, pois o código executado pelo ERP não foi alterado.
