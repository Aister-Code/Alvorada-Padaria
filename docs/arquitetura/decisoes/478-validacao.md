# DEC-CATALOGO-478 — revisão única de itens

Decisões utilizadas: DEC-CATALOGO-478, DEC-CATALOGO-477, DEC-CATALOGO-476 e DEC-CATALOGO-475. Fonte humana, auditoria de elegibilidade e aprovação em [DEC-CATALOGO-478-fonte.md](DEC-CATALOGO-478-fonte.md). Linha de base registrada antes da implementação; nenhuma alteração antiga foi incorporada à tarefa.

## Etapas concluídas

1. Consulta de revisão somente leitura: `operations/changes:reviewPreview` usa a autorização, unidade, atribuição do entregador, resolvedor comercial e fingerprint existentes. Aceita ausência de mudança apenas para consultar a revisão. As mutações mantêm suas validações, permissões, autorização e idempotência anteriores. A consulta não grava pedido, histórico ou evento.
2. Revisão compartilhada: `OrderChangeEditor` reutiliza `OperationalSaleReceipt`, unindo itens existentes e novos em uma lista vertical, com quantidade/peso, nome, sabores, opções, retiradas, adicionais, nota e subtotal. O preço unitário aparece na edição individual, sujeito às regras anteriores. A entrada Adicionar itens fica após a lista; total previsto e ação final ficam no rodapé canônico.
3. Edição em rascunho: o toque abre `OrderConfiguredItemEditor`/`ProductSheet`/`PizzaBuilder` ou `OperationalSaleLineDialog`. Um item novo usa a prévia autorizada, sem consultar uma chave que ainda não existe no pedido. A edição individual dentro de uma revisão não salva o pedido; a ação final envia o conjunto. A edição direta de um item mantém a gravação/solicitação direta já existente. Falhas conservam escolhas; repetição após resposta perdida conserva payload e operationId.
4. Entradas e mobile: conferidos os consumidores existentes, mantendo seus controles de acesso. Teste visual com componentes reais em 319px, dia e noite com texto ampliado, incluindo inclusão de Misto Quente no pedido com pizza de dois sabores, retirada preservada, edição da quantidade, reabertura da pizza e salvamento conjunto em dados isolados.

## Elegibilidade e preservação

| Grupo | Resultado |
| --- | --- |
| Balcão | A inclusão na ficha expandida volta ao resumo vertical compartilhado; toque no item mantém o editor do cardápio. |
| Mesas, comandas e contas | Edição comercial já autorizada herda o resumo. Consumo e rodadas mantêm seus componentes nativos. |
| Cardápio/WhatsApp e acompanhamento operacional | Entradas comerciais existentes herdam o mesmo editor, sem novas permissões. |
| Encomendas existentes | Editor compartilhado atualizado; formulário de nova encomenda preservado. |
| Atendimento/Produção | Regras comerciais e restrição da produção a gerente/proprietário preservadas. |
| Caixa, financeiro e Alterações | Salvamento, solicitação e aprovação conservam o encaminhamento anterior. |
| Entregas/Expedição | Mesmo resumo quando autorizado; unidade, papel e atribuição continuam obrigatórios. |

PDV novo, sacola pública, consumo/rodadas, nova encomenda, conferência, histórico, trocas/correções e cancelamento com motivo não foram substituídos. Não foram cadastrados produtos, opções ou preços. A substituição bloqueada do último item não foi ativada.

## Validações

- 234 testes do núcleo aprovados: changes backend (78), OrderChanges (51), OrderChangeReview (8), OrderConfiguredItemEditor (11) e OrderActionsMenu (86). Os relatórios das últimas execuções de cada suíte estão na pasta de evidências; a execução final das três suítes de UI passou com 145/145.
- Regressão de entradas e fluxos preservados: 217 aprovados e 9 falhas preexistentes em 13 arquivos. Os 11 arquivos aprovados cobrem Balcão, Mesas, produção presencial/cardápio, acompanhamento, Expedição, financeiro e Encomendas, além da revisão nativa do PDV.
- As sete falhas de `OrderSectionActions.test.tsx` são expectativas antigas sobre consultas de disponibilidade/alerta; esse teste substitui o editor por mock. As duas de `ReceptionFlow420.test.tsx` esperam a copy antiga de avisos administrativos. Os dois testes e seus componentes (`OrderSectionActions`, `OrderActionsMenu`, `AdministrativeArrivalNotice`) conservam os hashes anteriores à tarefa. Não foram alterados para encobrir essas falhas.
- TypeScript aprovado (`tsc --noEmit -p tsconfig.app.json --incremental false`). ESLint aprovado nos arquivos alterados. Após a checagem, a única alteração de produção adicional foi eliminar a repetição do rótulo Retiradas/Adicionais no resumo, conferida visualmente e na regressão final de UI.
- `npm run guard:all` aprovado após a implementação; execução de fechamento registrada em `guard-all.log` na pasta de evidências. Confere linha de base, decisões, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos canônicos.

## Observação encontrada na conferência

Ao salvar a inclusão, o fluxo comercial anterior pode encaminhar o pedido para preparo. A ficha expandida mantida pela fila usa `openedSummary` em `src/pages/presencial/page.tsx` e pode conservar o total do snapshot anterior quando o pedido sai da fila atual, embora o editor tenha validado o novo total e os itens já estejam atualizados. Esse comportamento da ficha/fila é anterior e não foi modificado nesta tarefa, que preserva encaminhamento e regras existentes. A revisão final exibiu corretamente R$ 78,00 para pizza de R$ 60,00 e dois lanches de R$ 9,00. Registrar essa limitação evita declarar atualizada uma parte da ficha que não faz parte deste editor.

## Evidências e atalho

Pasta externa: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-revisao-itens-478`.

Capturas: `review-day.png` e `review-night-large.png`. Prévia isolada: https://padaria.local:5203/.codex/qa/478-mobile.html; noite e texto ampliado com `?theme=night&scale=large`. Pedidos de demonstração em memória; nenhuma gravação em pedido real.

Atalho preservado em https://padaria.local:5173/. Página principal e módulo atualizado responderam HTTP 200 com certificado validado. Backend local existente sincronizado sem geração de arquivos; consulta nova confirmada pela validação de argumentos no endpoint local. A CLI removeu automaticamente a indicação de deployment local do arquivo de ambiente durante a sincronização manual; a mesma indicação anterior foi restaurada, preservando URL e configuração. Manifesto, workers, permissões e segurança não foram alterados. Fechar e reabrir o atalho no celular carrega a versão servida; não houve controle remoto do aparelho.

Auditoria consolidada em [478-auditoria.json](478-auditoria.json). Sem staging, commit ou push Git.
