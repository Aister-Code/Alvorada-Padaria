# DEC-CATALOGO-472 — ficha limpa do Balcão

Decisões: DEC-CATALOGO-472, DEC-CATALOGO-452, DEC-CATALOGO-412, DEC-CATALOGO-340, DEC-CATALOGO-470 e DEC-CATALOGO-471. Fonte humana e limites em [DEC-CATALOGO-472-fonte.md](DEC-CATALOGO-472-fonte.md); proposta original em [472-proposta-aprovada.html](472-proposta-aprovada.html).

## Implementação

OrderSummaryCard aplica a apresentação aprovada somente aos pedidos de Balcão, sem modificar a apresentação de Mesas ou a retomada dos rascunhos. A identificação e o contexto aparecem uma vez; número e horário preservam a divisória vertical. A primeira expansão mostra os itens, e mantém seleção única e posição ao paginar. Cartões recolhidos conservam a grade/lista e acomodam as ferramentas sem comprimir o nome.

InlineOrderSection e OperationalSaleReceipt apresentam quantidade, produto, sabores, subtotal e observações úteis. Composições completas permanecem na ficha do produto. Retiradas e adicionais conservam seu contexto; itens cancelados recebem identificação e não oferecem edição. Toque no item encaminha sua identidade ao OrderChangeEditor existente, com configuração canônica ou campos preenchidos do item escolhido. O restante do pedido permanece no snapshot para os controles de concorrência e autorização. Controles físicos por item permanecem disponíveis quando o backend os autoriza.

OrderActionsMenu reúne edição, correção, troca, retorno e cancelamento em uma instância, respeitando disponibilidade factual e permissões. Adicionar itens contextual e Histórico têm um acesso cada; a impressão continua direta e compacta. O histórico conserva autoria, eventos, conferência, alterações e retornos. Pendências permanecem junto ao pedido. Pagamento e entrega são suportes contextuais; nenhuma seção vazia de Entrega é exibida.

BalcaoOrderConfirmation somente encaminha um pedido aberto/reaberto com itens não enviados para VendaPage. A primeira revisão é uma consulta; envio continua exclusivamente na confirmação canônica com hash, requestId, concorrência e recuperação existentes. Fechar a revisão retorna à ficha de origem, sem gravação. As etapas posteriores mantêm as ações de preparo, conferência e serviço existentes. Pagos e cancelados preservam consulta histórica. Nenhum backend foi alterado.

## Validação

**218 testes aprovados em sete suítes**, consolidados por suíte a partir das últimas execuções completas: Presencial (39), OrderSummaryCard (54), OrderItemsPreview (21), OrderActionsMenu (83), OperationalOrderFacts (11), PDV/retomada (5) e confirmação do Balcão (5). TypeScript e ESLint passaram. **npm run guard:all** passou, incluindo linha de base, escopo, decisões, fontes, primitivos e staging vazio.

O novo cenário de tocar um item revelou propagação indevida da solicitação ao menu interno do editor; o pedido de edição e os portais de inclusão/histórico agora pertencem somente à instância externa. O worker interrompido nessa primeira tentativa não é contado como validação. A suíte completa de ações foi repetida após a correção e a inclusão do cenário de histórico em ficha encerrada: 83/83, sem erros. Uma expectativa histórica antiga foi alinhada ao formato de quantidade canônico já existente, sem alterar a apresentação de quantidade.

Conferência real de dia e noite em 360px e noite com leitura ampliada em 320px: itens na primeira expansão, moeda inteira, menu único, edição direta da pizza com dois sabores, revisão nativa antes de confirmar, preservação do número/cliente e retorno sem gravação. Nenhum corte horizontal no documento ou nos cartões em 320px. Capturas 01–05 registram ficha, revisão e edição; as finais de dia/noite usam 360px.

Relatórios e capturas estão no diretório externo `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-balcao-472`.

Prévia HTTPS com componentes reais e Convex em memória por sessão: https://padaria.local:5199/.codex/qa/472-mobile.html; modo noite com `?theme=night`. Dados de teste, sem acesso a pedidos reais e sem mutações de atendimento real. Servidores anteriores preservados.

Linha de base: 2123 entradas, HEAD `3f15be8a8e9a779d9448c6123e661e313b1518d4`. Arquivos fora do contrato permanecem protegidos; sem staging, commit ou push.
