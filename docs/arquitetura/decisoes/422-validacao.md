# DEC-CATALOGO-422 — Entrada, autorização e pendências sem repetição

Decisões utilizadas: DEC-CATALOGO-422 e DEC-CATALOGO-421. Fonte: [DEC-CATALOGO-422-fonte.md](DEC-CATALOGO-422-fonte.md).

## Resultado implementado

- O acesso rotineiro saiu do contêiner fixo sobreposto. O botão discreto abre voluntariamente as pendências e fica ausente enquanto o diálogo está aberto. Informação rotineira não cria uma chegada visual e pode ser consultada no histórico existente, mesmo sem ciência. Abrir/fechar/consultar não escreve recibos.
- Motivos iguais no mesmo pedido e mesma próxima ação são resumidos. Estados de autorização diferentes, pedidos diferentes ou motivos diferentes não são fundidos. O histórico, os registros de correção e os controles de cada item permanecem íntegros.
- Solicitações administrativas, PIN, retorno autorizado e alterações comerciais factualmente pendentes podem gerar alerta. Cancelamentos conservam sua faixa especializada, sem segundo alerta visual. Os dados continuam limitados ao destinatário e unidade admitidos pelo servidor. Uma ciência legada não esconde uma decisão pendente.
- A faixa usa o mecanismo canônico de aviso persistente, que agora compõe avisos simultâneos. A apresentação fica no slot do diálogo ativo e respeita a operação em andamento. Analisar não aprova: abre o controle existente. Alterações comerciais usam OrderChangeHistoryRecord/Decision com a permissão/versão atuais e propagação de processamento ao modal.
- Vibração solicitada em um pulso por chegada/burst, depois da interação admitida pelo navegador; não se repete por renderização ou versão da mesma solicitação. O estoque inicial é silencioso. Falha ou ausência de suporte mantém a fila visual.
- Em Menu → Alertas de autorização, ou três pontos do alerta → Alertas neste aparelho, é possível configurar vibração e ativar o aviso nativo. A permissão só é pedida pelo clique explícito. O som pertence à configuração do aparelho: não há tom sintetizado que ultrapasse o modo silencioso. Notificações do sistema usam texto genérico sem cliente, mesa ou valor na tela bloqueada. A abertura não executa decisões.

## Limites e preservações

O aviso nativo de autorização depende da página aberta/conectada, da permissão e do navegador. Esta tarefa não liga transporte push externo de autorizações com o aplicativo fechado. O transporte de entrega existente permanece separado. Vibração física/som/Não Perturbe precisam ser observados no aparelho real; testes isolados verificam chamadas e preferências, sem garantir hardware.

Solicitações administrativas genéricas não concedem desconto nem permissão comercial permanente. Alterações vinculadas ao pedido continuam no controle comercial autorizado. As autorizações de PIN e cancelamento continuam nos controles próprios. Nenhuma credencial, pedido real ou presença foi criada/modificada para QA.

## Auditoria e validação

Evidências externas em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa422/`. A captura `task-start.json` antecede qualquer alteração do repositório nesta tarefa. Contrato/baseline anteriores foram preservados. O contrato foi estendido, antes da edição, apenas para permitir a propagação de processamento pelo componente canônico OrderChanges; os estados anteriores à extensão estão em `contract-before-busy.yaml` e `baseline-before-busy.json`. A prova de escopo final compara contra a captura original.

Na primeira execução houve limitação de inicialização dos workers de testes. A bateria principal foi executada com dois workers em threads: **14 suítes / 253 testes passaram** (`final-tests.log`). Após completar a retenção do resultado da autorização no histórico e a propagação de processamento, a reexecução de backend/feedback passou em **43 testes**; o worker da suíte de detalhe não iniciou nessa execução. Essa suíte foi então executada isoladamente e passou **20/20**, incluindo um caso adicional de Analisar, vínculo e processamento sem aprovação administrativa genérica (`review-final-tests.log`). São **254 casos distintos verificados**, sem falha funcional restante. As expectativas antigas de ciência de solicitação foram adequadas ao comportamento aprovado: a decisão permanece pendente e exige Analisar.

O build final passou (`build-final.log`) e o lint final dos arquivos alterados passou (`lint-final.log`). O build conserva o aviso já existente de tamanho do bundle. Guard e prova de escopo finais são registrados em `guard-closure.log` e `scope-proof.json`.

As funções foram atualizadas com sucesso no backend local já existente, porta 3210, com geração de código desativada (`local-update.log`, “Convex functions ready!”, saída zero). O preview está em `https://padaria.local:5173/`. O procedimento restaurou `.env.local` e removeu o arquivo temporário de credenciais; não operou pedidos reais nem ativou serviços externos.

QA `.codex/qa/422-mobile.html`: componentes reais com dados explicitamente ilustrativos, sem Convex client, sessão, credencial ou RPC. Em quadros de 360 px, dia/noite, foram conferidos entrada sem modal automático, faixa urgente com Analisar, abertura voluntária das pendências, motivo repetido resumido em uma linha e ausência do disparador sobre o diálogo. A faixa foi transferida ao slot do modal sem sobreposição. Evidência: `pendencias-sem-duplicidade-dia-noite.png`. As decisões mostradas nesse fixture são locais e não representam aprovação de um pedido real.

Sem staging, commit, push ou alteração de HEAD/branch.
