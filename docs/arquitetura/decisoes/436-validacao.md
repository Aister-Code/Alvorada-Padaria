# DEC-CATALOGO-436 — Entrega e validação

Fonte humana: `DEC-CATALOGO-436-fonte.md`. Bases preservadas: DEC-CATALOGO-435 e DEC-CATALOGO-432. Contrato: `.codex/current-task.yaml`, tarefa `correcao-direta-troca-entrega-436`.

## 436.01 — Correção dirigida à pessoa

- Solicitação pelo menu canônico do pedido: item, responsável elegível, motivo rápido/Outro, texto ou áudio e mídias complementares privadas. Campo da mensagem com contorno suave.
- Autoria e disponibilidade/substitutos manuais existentes determinam as opções. A pessoa solicitante pode escolher a si própria quando elegível. Não foi criado registro fictício de presença nem integração antecipada com ponto.
- A correção aparece diretamente no posto de preparo escolhido. Corrigido registra o preparo pendente do item e sua execução em uma ação; itens de outras rodadas e demais itens são preservados.
- Correções anteriores continuam acessíveis. A conclusão canônica de correção anterior preserva autorização, histórico e nova conferência, sem o passo intermediário Ir para preparo.
- Uma correção aberta também bloqueia confirmação/encaminhamento, disponibilidade para o entregador e baixa de serviço nas travas canônicas existentes. O bloqueio termina após o recebimento ou a entrega exigidos pelo destino.
- Retorno ao solicitante: Conferido e recebido ou devolução com motivo/mídias para outro ajuste. Quando houver entrega à mesa, o recebimento mantém A entregar até a confirmação física. Nos demais destinos, receber encerra a ocorrência sem inventar entrega à mesa.

## 436.02 — Troca pelo próprio atendente e entrega

- Troca simples de bebida revendida de atendimento em mesa, reutilizando o catálogo, a montagem e o cálculo oficiais. Pode trocar somente parte da quantidade.
- Eu permite Concluir e entregar ou Salvar para entregar depois. Outra pessoa elegível pode receber a tarefa; os valores só são aplicados quando ela executar a troca, com nova revisão do orçamento.
- Apenas o item escolhido é alterado. Os demais itens e rodadas permanecem intactos. O total e a diferença são recalculados no servidor; valores enviados pelo cliente não substituem o preço oficial.
- Pagamento realizado/fechamento, reembolsos, cancelamentos, edição geral e retorno de preparo conservam os bloqueios e autorizações existentes. Não se concedeu permissão geral para editar preços.
- Operações atômicas, revisão de versão/snapshot, prevenção de duplo toque e nova tentativa idempotente. Falha mantém o rascunho. Uma troca já executada pode retornar para ajuste sem realizar outra substituição ou cobrar novamente.

## 436.03 — Acompanhamento, histórico e mobile

- Menu vertical canônico: Acompanhamento e Histórico. Setor, solicitante, executor e fatos de recebimento/entrega ficam no acompanhamento; o cartão mantém item, motivo e próxima ação.
- Histórico imutável com quem fez, o quê, quando, motivo, evidências privadas e valores daquele evento. Pesquisa por colaborador, pedido, item e período; filtros factuais de mesa/canal, tipo e situação. Consulta local ou de todos os pedidos autorizados, com paginação inclusive quando uma página não tem correspondências.
- Registros anteriores permanecem no histórico existente. A pesquisa nova cobre os eventos de correção/troca do novo fluxo; não houve migração nem reescrita do histórico anterior.
- Componentes reais compartilhados em dia/noite, com superfícies grafite/oliva e controles canônicos. Prévia em `https://padaria.local:5173/.codex/qa/436-mobile.html`, em 320/360/390 px. A demonstração intercepta todas as gravações; não altera pedidos reais.

## Evidências e verificações

Arquivos de execução: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa436`.

- `release-validation.log`: **56 testes aprovados**, incluindo **17 testes do novo fluxo** e a repetição dos 39 testes de conferência afetados pela trava final de encaminhamento/serviço. Incluem troca própria/parcial/delegada, preço oficial, pagamento bloqueado, conflito, idempotência, correção de rodada anterior, conclusão de registro anterior, autorização, nova tentativa sem cobrança, leitura privada de foto e filtros do histórico.
- `regression-final.log`: **200 testes de regressão do servidor aprovados**.
- `ui-final.log`: **158 testes de interface aprovados**, incluindo os componentes de troca/solicitação, próxima ação, falha com rascunho, duplo toque, catálogo restrito, menus, avisos e pesquisa. Total distinto, descontando a repetição dos testes de conferência: **375 testes aprovados**.
- `lint-final.log` e `lint-complete.log`: ESLint sem erros nos arquivos funcionais alterados.
- `build-final.log`: `npm run build` aprovado, incluindo tipagem e bundle de produção. `release-types.log`: tipagem repetida após a defesa final de encaminhamento/serviço, aprovada. Avisos de anotação de dependência e tamanho de chunk não impediram a compilação.
- `guard-first.log` e `guard-final.log`: guard:all aprovado. Defesa final novamente verificada em `guard-release.log`.
- `scope-proof.json`: comparação independente com a captura original anterior à tarefa, sem arquivos fora do contrato, staging, mudança de branch ou HEAD. O ajuste de escopo dos quatro arquivos canônicos foi registrado antes das respectivas edições, com cópias originais externas.
- `backend-release.log`: funções/esquema publicados somente no backend local já existente, com codegen desabilitado. Nenhum arquivo gerado foi alterado.
- `local-validation.json`: contagens e hashes de **14 tabelas operacionais idênticos** antes/depois da atualização. Sem trocas, entregas, correções ou lançamentos reais criados pelo teste.
- `troca-dia-noite.png` e `troca-320-dia-noite.png`: componentes reais nas duas aparências. Em 320 px, largura de conteúdo e largura disponível coincidem nos dois frames, sem rolagem horizontal. CTA e valores visíveis.

A validação visual percorreu troca própria no dia e autorização → Corrigido → nova conferência no modo noite. As mídias utilizaram testes isolados de armazenamento/leitura privada e o compositor existente; não se afirma teste da câmera física do celular. O CLI local removeu temporariamente a seleção de deployment do arquivo ignorado de ambiente; a seleção local foi recomposta a partir da configuração existente, sem alterar a URL do aplicativo, e as publicações seguintes preservaram os bytes desse arquivo.

O HTML aprovado foi arquivado sem alteração: SHA-256 `85e279ada449c2cbb48df07d76744027f591ed99d54be0d92a029ebbab419969`, idêntico ao original. Nomes, Mesa 12 e preços das imagens são demonstrativos. Sem commit ou push. Aguardando conferência humana do mobile antes de ampliar o roteiro para outras telas.
