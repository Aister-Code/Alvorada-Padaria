# Validação DEC-CATALOGO-500

O último item agora usa Cancelar este pedido? na própria confirmação canônica. Após escolher Cliente ou Estabelecimento, Confirmar cancelamento envia o comando final existente, sem abrir Revisar cancelamento. Em um fluxo já elegível que exige autorização, a ação é Solicitar cancelamento e reutiliza a escolha de responsável vigente. Não foram ampliadas permissões.

Excluir um item quando restam outros mantém Confirmar exclusão e a revisão do pedido antes do salvamento. O cancelamento integral iniciado por outros comandos conserva seu contrato. Sacola, rascunhos, backend, schema e pagamentos não foram alterados. A mudança se aplica pelo OrderChangeEditor compartilhado de Balcão, Mesas/comandas, Delivery/Atendimento/Cardápio, Encomendas e demais entradas autorizadas.

O envio de cancelamento recebe explicitamente linhas, inclusões, preços e Solicitado por. Não depende de atualização assíncrona do estado React. Origens anteriores na mesma edição são preservadas, assim como fingerprint, operationId, bloqueio de cliques repetidos, conflito e retry. Também foi corrigido o fechamento da janela quando a consulta ao vivo desmonta o editor antes de a resposta confirmada da mutation chegar. O callback de fechamento nessa condição só ocorre após resultado approved ou pending validado.

## Verificações concluídas

- 83 testes direcionados aprovados: OrderChanges 70, OrderItemRemovalDialog 7 e OrderItemRemoval 6. Cobrem confirmação única, escolha obrigatória, item remanescente, autorização, bloqueio de clique repetido, erro/retry com o mesmo payload e operação, origens distintas e a corrida entre consulta ao vivo e resposta do cancelamento. Relatório final-tests.json. Os primeiros processos com pool forks tiveram falha de inicialização de worker; não foram contados como testes executados. A execução final usou pool threads, sem relaxar assertions ou timeouts.
- TypeScript do aplicativo, ESLint e Prettier dos quatro arquivos de código/teste alterados passaram. O teste OrderItemRemoval permaneceu protegido e sem alteração.
- Mobile dia/normal e noite/ampliado em viewport real de 319×704, desktop dia/normal em 1280×720. Nenhum campo livre de justificativa na confirmação, sem overflow horizontal. Escolhas com 44px; botões do rodapé com a mesma altura: 56px no mobile quando há quebra do texto e 44px no desktop. Seleção e comandos também foram exercitados por teclado.
- No fluxo real em memória do preview, o pedido #000024 com pizza de dois sabores foi cancelado em um clique final, depois de selecionar Cliente. Abertos passou de 3 para 2, sem revisão intermediária nem janela residual ao concluir a atualização. O contexto expandido do pedido cancelado permanece até ser recolhido, conforme comportamento já existente; não foi criado outro comportamento de fila.
- O histórico real mostrou Solicitado por: Cliente, Tradicional e Moda Alvorada, Retiradas: Sem cebola, Sem orégano em cada metade, Observação: Teste de sistema e total de R$ 120,00 para R$ 0,00. Evidências mobile-historico.txt/jpg e ui-evidence.json. Nenhum pedido comercial real foi modificado.
- O endereço https://padaria.local:5173/?v=500 e os dois módulos afetados responderam HTTP 200 por HTTPS na rede local, com certificado validado e marcadores da implementação atual. O atalho existente usa a mesma origem. Não se afirma que o cache de um aparelho remoto tenha sido controlado.

Evidências e log do guard final: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cancelamento-direto-500. O preview 500 reutiliza o transporte isolado em memória da sessão 498 na porta 5216.

Decisões usadas: DEC-CATALOGO-500, DEC-CATALOGO-499, DEC-CATALOGO-478 e DEC-CATALOGO-483. DEC500 substitui apenas a etapa separada Revisar cancelamento da DEC499. Baseline do repositório sujo preservado; guard obrigatório: npm run guard:all. Sem staging, commit, push ou implantação de backend.
