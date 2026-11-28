# DEC-CATALOGO-337 — Etapas em linhas, conversas e Pedido expansível

Status: approved_later. Data: 12/10/2026. Fonte: conversa local desta tarefa.

## Solicitação e aprovação

O usuário pediu cinco ajustes: (1) conversa no resumo de cada etapa antes do chevron, com lista de nomes para escolher cliente e ícone por cliente na etapa aberta; (2) cardápio sem contorno de destaque; (3) retirar Agora e Próximo; (4) retirar item do trecho de nome e horário; (5) Pedido apenas com quantidade de itens e chevron, revelando especificações e observações.

As imagens fornecidas são as duas referências locais listadas no contrato. A proposta foi mostrada em pedidos-enxutos-conversas-por-etapa.html, variantes Etapas em linhas e Grade preservada. A recomendação comunicada foi Etapas em linhas, com nome/horário, ícones, Pedido independente e total/aceite à vista. A seleção registrada da visualização foi Etapas em linhas.

Aprovação humana posterior: “implemente informando cada etapa concluida”. A aprovação autoriza os cinco pontos enumerados e os elegíveis comunicados na resposta anterior.

## Escopo aprovado e fontes verificáveis

1. Principal: substituir a grade dos contadores por linhas de etapas, preservando títulos de setores, contagens reais, navegação e hierarquia de cores. Balão de conversa antes do chevron. Abrir lista somente de clientes elegíveis da etapa e unidade, com nomes e chevrons; desambiguar pedidos quando necessário. Manter conversa por pedido. Consultas somente leitura, paginadas, autorização no servidor, telefone válido, número ativo e concessão de atendimento pelo WhatsApp. Sem API, mensagens automáticas, novos estados ou limpeza automática de avisos. Não acrescentar busca nova ao diretório; conservar consultas existentes por nome/celular.

2. CatalogShareAction canônico: retirar fundo/contorno de destaque; manter localização, ícone, área de toque de 44 px, autorização, opções de compartilhamento e endereço público pendente.

3. Resumo interno da sequência somente com ícones e etapas concluídas em laranja; remover linhas Agora/Próximo. Detalhe/histórico expandido conserva fatos, nomes, horários e acessibilidade. Etapas futuras continuam informativas e não clicáveis. Cancelamento, revisão e impedimento continuam visíveis. Preservar acompanhamento público do cliente.

4. Identificação com nome/horário sem resumo de produtos, tanto recolhida quanto expandida, chat antes do chevron na extrema direita. Total, aceite autorizado e cestinhas factuais permanecem visíveis. Preservar contraste e escala de DEC-334.

5. Pedido · N itens com expansão própria, independente do card geral. Detalhes completos e observações somente dentro dessa seção, sem cópias sempre abertas. Reutilizar InlineOrderSection, OrderItemCard/OperationalItemCard e consultas já autorizadas; carregar conteúdo no acesso ao Pedido. Preservar a semântica existente da soma de quantidades e todas as unidades/valores comerciais. Não esconder receitas ou controles necessários ao preparo ativo, conferencia física ou recebimento. Manter Entrega/Pagamento/Etapas/Histórico independentemente expansíveis.

Elegíveis comunicados: principal, Delivery, Todos por setor, Conferência, Entregas, Caixa e pedidos individuais de Balcão/Mesas em dia/noite e escalas P/M/G. Colaborador só vê pedidos permitidos; entregador apenas pedidos próprios; mesa livre/agrupada sem cliente/telefone não oferece conversa. Cards de tarefas/receita de produção conservam produto e orientação essencial.

Fontes técnicas: ManagerSummary.tsx (contadores atuais), CatalogShareAction.tsx (único destaque de compartilhar), OrderSummaryCard.tsx (card canônico), OrderTracking.tsx (observações atualmente fora de Pedido), OrderStepTimeline.tsx/OperationalTimelines.tsx (resumos), manualOrderContacts.ts e orderCardHelpers.ts (gates/estados/contatos). Consultas de filas existentes conservam roles, unidade, setor, atribuição e paginação.

## Execução e limites

Registrar contrato e baseline antes de editar. Avisar cada ponto concluído. Validar integrações, autorização, paginação, expansão independente, notas, público preservado e guard:all. Sem novos pedidos reais, envio de WhatsApp, alterações de usuários/PINs/preços, tabelas novas, instalação de drivers, impressão física, publicação HTTPS, staging, commit ou push. A ficha de 80 mm de DEC-ERP-336 permanece protegida em seu trecho funcional; mudanças no mesmo arquivo somente para o card aprovado.
