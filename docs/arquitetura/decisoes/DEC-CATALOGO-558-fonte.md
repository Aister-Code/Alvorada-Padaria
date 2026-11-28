# DEC-CATALOGO-558 — Correções de localização, comissões e Minha área

## Evidências

- O usuário aprovou o cartão de entrega em “perfeito!! implemente” e pediu a avaliação de correção de localização. A tela aprovada está em `cartao-entrega-menu.html` e a aplicação de seu layout está delimitada na DEC-CATALOGO-557.
- O usuário pediu comissão configurável para entregas e correções de localização e Minha área para os colaboradores. O fluxo foi apresentado em `entregas-comissoes-minha-area.html`.
- O usuário confirmou “implemetne tudo que aprovamos” e acrescentou a marcação antes do encaminhamento, cancelamento ou ajuste conforme as vendas antes do pagamento e responsabilidade do empreendedor após o pagamento. O protótipo consolidado é `entregas-comissoes-conferencia.html`, SHA-256 `57CF37609533D77512D7A84A36F4CA9E49EF2863E80E2CAD22500067C15C06B3`.
- DEC-CATALOGO-270 trata do acesso do entregador vinculado. DEC-CATALOGO-357 e DEC-CATALOGO-358 tratam do destino, do cadastro e da autorização gerencial após saída. DEC-CATALOGO-556 fornece a ficha, a rota e os fatos de entrega. O registro de venda e suas revisões estão em `convex/operations/finance.ts`, `convex/operations/changes.ts` e `convex/schema.ts`. O acesso Meu perfil já é apresentado por `src/pages/dashboard/_components/DashboardHeader.tsx` e pelo menu canônico.

## Comportamento para conferir

1. A equipe autorizada assinala **Localização imprecisa** no bloco do destino antes de atribuir. A marcação e a observação acompanham o pedido, incluindo uma solicitação de conferência para o entregador. O controle permite corrigir ou desmarcar a informação antes do encaminhamento.
2. O entregador vinculado vê a solicitação no destino e abre **Corrigir localização**. Pode enviar referência, pino ou ambos. Antes da validação, pode retirar a sugestão. A gerência valida ou recusa, registrando o fato no histórico. A rota do pedido usa a referência ou ponto aprovado. Troca de destino após a saída segue autorização gerencial e a cotação existente. Uma alteração no cadastro do cliente exige ação separada e explícita.
3. A gerência configura a comissão por ação e unidade. Uma conclusão física elegível gera um lançamento. A correção enviada aparece em análise e passa a receber após validação. Cada lançamento usa o valor e a versão da regra vigentes no fato de origem. A chave de origem impede duplicação por clique repetido, reenvio ou concorrência. A vigência se aplica aos novos fatos.
4. Uma alteração comercial relevante ou cancelamento reabre a revisão das comissões em aberto daquele pedido. A gerência pode manter, ajustar ou cancelar cada lançamento com histórico de autor, horário, versão da venda, valor anterior, valor final e motivo. A inscrição do estado de revisão pode aproveitar a revisão comercial já persistida. Antes de registrar pagamento, o servidor relê a versão da venda e a situação do lançamento na mesma transação.
5. Depois do pagamento, o valor pago permanece no extrato. Uma alteração posterior da venda gera registro gerencial de impacto para o empreendedor, associado ao pedido e à alteração, com deduplicação. O lançamento da comissão e a prestação de contas do cliente têm trilhas próprias.
6. **Meu perfil → Minha área** está disponível aos colaboradores autenticados. Ganhos exibe análise, revisão, a receber, pago e cancelado, com referência ao pedido. Informes exibe comunicados, regras aplicáveis e comprovantes disponíveis. Meus dados apresenta o cadastro e permite solicitar atualização com revisão de quem tem acesso ao cadastro.
7. A apresentação usa o cartão, os botões, os diálogos e os campos canônicos. Acesso por sessão, unidade, vínculo do entregador e permissões da gerência. Cadastro e extrato são lidos com identidade do servidor. O protótipo usa valores, nome, endereço e ponto de exemplo. A primeira implementação precisa ser validada com testes e preview antes da conferência no celular.

## Arquivos exatos propostos para DEC-CATALOGO-557 e DEC-CATALOGO-558

Contrato, linha de base e fontes

- `.codex/current-task.yaml`
- `.codex/worktree-baseline.json`
- `docs/arquitetura/decisoes/pizza.yaml`
- `docs/arquitetura/decisoes/DEC-CATALOGO-557-fonte.md` (novo)
- `docs/arquitetura/decisoes/DEC-CATALOGO-558-fonte.md` (novo)

Servidor e tipos

- `convex/schema.ts`
- `convex/_generated/api.d.ts`
- `convex/operations/dispatch.ts`
- `convex/operations/dispatch.test.ts`
- `convex/operations/deliveryCorrections.ts` (novo)
- `convex/operations/commissions.ts` (novo)
- `convex/operations/commissions.test.ts` (novo)
- `convex/operators/collaboratorArea.ts` (novo)

Apresentação e entradas

- `src/pages/catalog/_components/OrderSummaryCard.tsx` (protegido no contrato atual)
- `src/pages/catalog/_components/OrderDeliveryPayment.tsx` (protegido no contrato atual)
- `src/pages/operations/OrderActionsMenu.tsx` (protegido no contrato atual)
- `src/pages/operations/DispatchPanel.tsx`
- `src/pages/operations/DeliveryRouteControl.tsx`
- `src/pages/operations/dispatch.test.tsx`
- `src/pages/operations/DeliveryLocationControl.tsx` (novo)
- `src/pages/dashboard/page.tsx`
- `src/pages/dashboard/_components/DashboardHeader.tsx`
- `src/pages/dashboard/_components/CommissionManagement.tsx` (novo)
- `src/pages/dashboard/_components/CollaboratorArea.tsx` (novo)

## Validação a executar na aplicação

- Sinalização, desmarcação e encaminhamento no catálogo e no PDV elegíveis. Entregador de outro pedido ou outra unidade não acessa a solicitação.
- Submissão, retirada, recusa e validação da correção. Conferir atualização da referência no pedido, no histórico e na navegação.
- Comissão por conclusão e correção com regra versionada, valor zero e replay. Alteração da venda antes do pagamento, cancelamento, ajuste, pagamento concorrente com alteração e alteração após pagamento. Conferir histórico e ausência de duplicação.
- Extrato por colaborador, comunicados, cadastro e revisão, permissões da gerência, modos dia/noite e mobile. Rodar testes, tipagem e guards.
