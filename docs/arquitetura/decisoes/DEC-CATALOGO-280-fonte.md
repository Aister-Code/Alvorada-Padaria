# DEC-CATALOGO-280 — Edição, cancelamentos e ajustes financeiros

Status: approved_later. Fonte: conversa local de 07/10/2026, após DEC-279.

## Aprovação verificável

Continuidade literal: “proximo passo”. Checkpoint anterior: cancelamentos e estornos, etapa 7.3.

1. Pergunta sobre cancelar inteiro ou parte dos itens/valores. Resposta: “permitir editar e cancelar parcial ou total.”
2. Pergunta sobre quem autoriza e quem solicita. Resposta: “Proprietário/gerente autoriza; equipe solicita”. Atendente, Caixa e Entregador solicitam conforme acesso ao pedido; entregador somente os próprios pedidos.
3. Pergunta sobre adicionar/trocar produtos, quantidades e observações com preços do sistema e autorização. Resposta: “Também permitir alteração manual de preço”. Preço manual é proposta explícita autorizada, nunca valor silencioso do navegador.
4. Pergunta sobre aumento após pagamento. Resposta: “Cobrança complementar no mesmo pedido”. Recebimentos efetivos separados, preservando o inicial; não criar outro pedido ou outra venda para o complemento.
5. Pergunta: “No cancelamento após pagamento, podemos calcular a devolução pelos itens cancelados, devolver a taxa de entrega apenas no cancelamento total e exigir que o Caixa registre a devolução efetivamente realizada, com forma, referência e horário?” Resposta: “Sim, seguir essa regra”.

## Execução autorizada

1. Matriz: solicitação com motivo, itens/quantidades/observações/preço propostos, antes/depois e saldo; proprietário/gerente aprova ou recusa. Pedido e pagamentos originais permanecem verificáveis no histórico. Equipe não aprova em nome do responsável.
2. Aplicar alteração somente na autorização atual e válida. Preparo/separação ativos usam composição autorizada; itens retirados param, já concluídos permanecem no histórico. Alterações novas exigem trabalho novo, sem reiniciar partes inalteradas. Comunicação e histórico no acompanhamento do cliente, mantendo privacidade dos dados internos.
3. Total menor com valor recebido gera devolução pendente; cancelamento total inclui entrega. Total maior gera cobrança complementar manual no próprio pedido nas formas já aprovadas. Sem ação automática no banco ou maquineta; Caixa registra a devolução realmente feita com forma/referência/horário e a conferência. Venda original conservada, ajustes vinculados e auditados.
4. Prestação de contas inclui valores realmente sob responsabilidade do entregador; devolução feita pelo Caixa não apaga o dinheiro ainda sob responsabilidade do entregador. Diferença, troco, maquineta e cestinha mantêm seus fluxos independentes. Atendimento somente conclui sem pendências; cancelamento não simula entrega/recebimento de cestinha. Mesas só desocupam com saída confirmada e situação financeira resolvida conforme DEC-279, preservando outras pessoas e nova ocupação.
5. Reutilizar Button, OperationalDialog, cabeçalhos, cards, campos, seleção canônica e OperationalProductPicker. Ações funcionais: Editar pedido, Solicitar alteração, Autorizar alteração, Recusar alteração, Cancelar pedido, Receber complemento, Registrar devolução e Conferir pagamento; campos Motivo, Quantidade, Preço unitário, Observação e referência nas formas existentes. Avisos reais de salvando/erro/conflito e hierarquia aprovados.
   Inclusão autorizada no item 3 da aprovação: seletor canônico aberto explicitamente por “Adicionar produto”, copy local já usada em `src/pages/dashboard/_components/CatalogMerchandisingSettings.tsx` no placeholder do seletor. Ao incluir, retorna ao formulário de edição; evita rolagem por todo o catálogo para encontrar o motivo. O controle compartilhado de alterações aparece uma vez no detalhe do pedido.
6. Sessão/unidade/perfil, vínculo, total e versões verificados no servidor. Operação idempotente, ator/horário/motivo antes/depois, propostas antigas bloqueadas se fonte/preço/disponibilidade/financeiro mudarem. Nenhuma atualização automática de registros anteriores. Filial e configurações protegidas conservadas.
7. Baseline/backup antes de alterações funcionais; testes em banco isolado, build/lint/tipagem/guard:all. QA local sem confirmar pedidos, devoluções ou recebimentos reais. Sem commit/push/staging/publicação. Conciliação bancária, taxas e plano de contas continuam no próximo checkpoint.

## Preservação inicial

Backup e hashes antes de editar em %TEMP%/alvorada-280-before/worktree.json. Contrato explícito DEC-280 e bases ativas; baseline oficial antes do código.

## Ampliações técnicas do contrato

O contrato foi ampliado antes de tocar declarações da API/consumidores e, depois, quatro fixtures de UI (Delivery, Presencial, Mesas e Recebimento), necessários para responder à nova consulta privada de alterações. Baselines anteriores foram conservadas no backup. A preservação final compara os hashes originais de antes de qualquer alteração funcional, descontando somente os caminhos explicitamente autorizados; não usa a recaptura para ocultar alterações anteriores. Expectativas antigas permanecem, com resposta explícita para a nova consulta.

## Implementação e evidências locais

1. Pedidos da Matriz: proposta justificada, antes/depois, estado Pendente/Autorizada/Recusada, responsável/horário e versão. Inclusão/troca pelo seletor de produtos canônico; quantidades, observações e preço manual conservados para revisão. Equipe solicita, proprietário/gerente decide; entregador só acessa seus pedidos. A fila está em Caixa → Alterações, com paginação; ações também nos detalhes de Delivery, Balcão/Mesas e Caixa.
2. Fonte e pagamento originais preservados. Proposta antiga não aplica quando pedido, preço/disponibilidade ou financeiro mudam. Recebimento/salvamento confirmado, idempotência e falha de rede sem perda de edição. Alteração autorizada atualiza filas dos setores; itens inalterados mantêm trabalho já realizado. Cancelamento interrompe itens ativos, sem inventar preparo, serviço ou entrega.
3. Complemento no mesmo pedido e devolução efetiva pelo Caixa com forma/referência/motivo/ator/horário. Saldo, troco adicional por pedido, maquineta, dinheiro sob responsabilidade do entregador e nova conferência são verificados no servidor. Venda original não é duplicada; mudanças financeiras têm ajustes vinculados. Cancelamento total devolve também entrega; parcial mantém a taxa. Valor manual zero exige conferência explícita, sem criar pagamento/venda fictícios.
4. Retorno de pedido cancelado em rota, cestinha, acerto e liberação física das mesas continuam independentes. Outra pessoa e nova ocupação não são alteradas. Cliente acompanha composição/total alterados e cancelamento sem visualizar motivo interno, dados de colaborador ou referência de recebimento.

### Validações

- Servidor: 614 testes em 35 arquivos, todos aprovados (`%TEMP%/alvorada-280-backend-final.log`). Novos cenários exercitam autorização, concorrência, preço manual, itens/produção, cancelamento, quatro formas de devolução, complemento sem segunda venda, troco adicional, responsabilidade do entregador, total zero e preservação das comandas.
- UI: 120 casos únicos em 12 arquivos. Regressão inicial teve uma fixture com consultas antigas da linha do tempo/Delivery; adapter atualizado para as consultas atuais, mantendo as expectativas de aceite. Reexecução de Recebimento + Delivery: 27/27; Editor final: 7/7 (`alvorada-280-ui-regression.log`, `alvorada-280-ui-last.log`, `alvorada-280-editor-last.log`). Demais casos aprovados na regressão e não somados novamente.
- Tipagem estrita do servidor sem erros (`alvorada-280-types-final.log`); tipagem da aplicação e build aprovados (`alvorada-280-build-latest.log`); lint aprovado sem mensagens (`alvorada-280-lint-final.log`). Build conserva avisos anteriores de anotações de dependência e tamanho do bundle; não são falhas de compilação.
- `npm run guard:all` aprovado: baseline/escopo, contrato, decisões ativas/fontes, copy, proteção/staging, fonte do catálogo e primitivos canônicos (`alvorada-280-guard-final.log`).
- QA em 320 × 640, 320 × 380 e 1024 × 768: sem transbordamento horizontal, modal com rolagem interna e CTA de 44 px visível. Motivo acessível ao focar mesmo com viewport reduzido; produtos abrem somente por ação explícita. Não foram enviados pedidos, solicitações, aprovações, pagamentos ou devoluções no banco local. Apenas consultas e abertura/fechamento do formulário.
- Screenshots em `%TEMP%/alvorada-280-before/`: `mobile-alteracoes.png`, `mobile-editar-pedido.png`, `mobile-editar-compacto.png`, `desktop-editar-pedido.png`. Aba temporária fechada e viewport restaurado; quatro abas do usuário conservadas.
- Backend atualizado apenas no preview local 3210, sem modificar `.env.local` ou configuração protegida. Exportações anterior/posterior confirmam 68 tabelas e 543 documentos existentes iguais; quatro tabelas novas vazias. Relatório: `database-preservation.json` no backup. Schemas de 65 tabelas anteriores iguais; três alterações aditivas autorizadas nas entidades de pedido, quatro tabelas de auditoria adicionadas.
- Preservação comparada à linha de base original: 1.400 arquivos fora do escopo iguais, configurações iguais, branch/HEAD iguais e staging vazio (`file-preservation.json`, `schema-preservation.json`). Nenhum commit/push ou publicação online.

Próximo checkpoint da etapa 7.3: conciliação bancária, taxas, plano de contas/departamentos e seus relatórios. O registro do ajuste está pronto; a agregação contábil desses ajustes e a integração com instituições financeiras não foram declaradas concluídas.
