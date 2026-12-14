# DEC-CATALOGO-340 — validação da implementação

Data: 12/10/2026. Decisões: DEC-CATALOGO-340, DEC-CATALOGO-332, DEC-CATALOGO-334, DEC-CATALOGO-337 e DEC-CATALOGO-338. Autorização e escopo: DEC-CATALOGO-340-fonte.md e .codex/current-task.yaml.

## Entrega numerada

1. As filas internas concentram etapas no Histórico do pedido: fatos realizados, etapa atual e uma próxima prevista. Não há banner de acompanhamento público, faixa de ícones ou chevron adicional da jornada dentro do card. Alertas de revisão/cancelamento e fatos fora de sequência continuam disponíveis.
2. O chevron aberto do card e das seções canônicas aponta para cima e fica laranja, com contraste próprio nos modos dia e noite.
3. O botão escrito de conversa repetido foi retirado do card; o ícone superior nativo continua disponível. O slot duplicado não é montado, evitando também a consulta redundante.
4. Os testes confirmam o contrato já aprovado do chat: leitura não encerra atendimento; Atendido encerra a pendência; uma nova mensagem reabre o alerta. Não houve envio de mensagem real nem mudança do canal ERP.
5. O resumo duplicado de Cozinha/setores abaixo do Total foi retirado do atendimento. Receitas, checklist, preparo, conferência, cestinhas, expedição, pagamento e impressão permanecem em suas funções.
6. Editar produto reabre ProductSheet/PizzaBuilder canônicos com a configuração disponível do pedido: tamanho, sabores, borda, adicionais, retiradas, quantidade e observação. Não duplica o item ao abrir. A edição básica não consulta todo o catálogo; adições e a ficha configurável carregam os dados apenas quando necessários.
7. Configurações são resolvidas e precificadas no servidor. Motivo, fingerprint, versão, idempotência, autorização exclusiva de gerente e auditoria permanecem. Alteração de receita renova o trabalho e exige nova conferência. Unidade/kg usam cálculo canônico, sem assumir preço ou unidade desconhecidos.
8. O padrão foi aplicado aos componentes equivalentes de Delivery, Balcão, Mesas, Produção, Separação/conferência, Cestinhas, Entregas e Caixa, incluindo seus consumidores mobile/desktop. Controles específicos das funções foram preservados.
9. Foram concluídos testes, tipagem, lint, compilação, conferência visual local, ativação local com cópias verificadas e guardas do contrato.

## Verificação automatizada

283 casos distintos aprovados, somando os escopos sem contar repetições:
- 26 casos de card, seções, contato e aceite.
- 102 casos de timelines, histórico, filas de atendimento e expedição. A revisão final de deduplicação passou 40 casos em duas suítes.
- 108 casos dos consumidores de Balcão/Mesas, Produção, Conferência, Cestinhas e Caixa.
- 47 casos de edição: 27 backend e 20 frontend.

Lint dos arquivos afetados aprovado. Tipagem de aplicação aprovada; tipagem estrita do backend afetado aprovada. A tentativa inicial de tipar todos os testes Convex incluiu erros antigos em testes protegidos; a validação final foi limitada ao runtime e testes afetados, sem alterar os testes protegidos.

Compilação Vite final aprovada (2917 módulos). Permanecem os avisos de anotação PURE da dependência Zod e tamanho de bundle; não houve alteração de dependências para esta entrega.

Guardas: npm run guard:all. O launcher usa o Node/pnpm já empacotado, com verify-deps-before-run=false; não aprova scripts de instalação de dependências. Os resultados finais estão em qa340/guard-final.log. Guardas de escopo, baseline, decisões/fontes, arquivos protegidos, UI e copy foram aprovadas antes da ativação; a execução final ocorre após este registro.

## Conferência no preview real

Perfil autorizado Ruth, sem leitura/exposição do PIN. Pedido existente #000002 foi apenas consultado; nenhum aceite, edição, cancelamento ou mensagem foi enviado.

Mobile 390 × 844, fonte grande, modos claro e noite: card com Pedido/Entrega/Pagamento recolhidos, Histórico aberto, recebimento com data completa e somente Pedido aceito como próxima etapa. Chevron aberto destacado; não há repetição textual de Conversa, Cozinha ou recebimento idêntico na auditoria. Não houve rolagem horizontal.

Editar pedido abriu o formulário e Editar produto reabriu a pizza com tamanho M (6 fatias), Sem orégano, quantidade 1 e observação Teste de celular. A ficha foi fechada sem salvar. O recebimento bruto idêntico e sem metadados é omitido somente na apresentação; eventos com autoria, receita, setor, item ou outro horário continuam exibidos.

Viewport de desktop 1280 × 800 também verificado sem rolagem horizontal. O tamanho temporário foi removido e as preferências originais Claro/Zoom normal foram restauradas.

Durante a execução simultânea de testes/compilação, consultas do backend local apresentaram timeouts de 1 segundo. O preview recuperou após retentativa; as telas finais carregaram. Isso não constitui prova de desempenho em produção e não autoriza alterações nas consultas protegidas. A consulta eager de produtos introduzida no editor desta tarefa foi eliminada dentro do escopo aprovado.

Evidências locais na pasta C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa340:
- delivery-historico-dia.png e delivery-historico-noite.png.
- edicao-produto-dia.png e delivery-desktop-noite.png.
- root-ui-final.json, history-dedupe-tests.json, history-dedupe-lint.json.
- agent-edicao-validation.log, agent-edicao-sha256.json e build-final.log.

## Preservação e ativação

Backend ativado exclusivamente em http://127.0.0.1:3210, sem codegen, alteração do arquivo schema.ts, env/config ou publicação HTTPS. O validator compartilhado recebeu o campo opcional necessário à configuração; propostas antigas permanecem válidas. O histórico foi deduplicado apenas no frontend.

Cópias antes/depois de banco e storage: 117050 bytes, conteúdo byte a byte idêntico; SHA-256 600f238274fef52fbb91c9be701c84a4e98399ea94bd13be82d7e0e5c91ee4d8. Evidência: qa340/preservation-proof.json. Provas de autorização negativa para consultas administrativas passaram. Nenhuma mutation real de negócio, mensagem, pedido ou usuário foi realizada na QA.

Usuários, PINs, formato de impressão, núcleo de chat e arquivos protegidos preservados. Os 1406 registros originais da linha de base mantêm seus hashes; somente o casing do caminho operacionalTimelines.test.tsx foi corrigido no contrato/baseline, com prova local, para corresponder ao nome real do arquivo no Windows.

Sem staging, commit, push ou publicação externa.
