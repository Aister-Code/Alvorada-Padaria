# DEC-CATALOGO-248 — Conferência e aceite do Atendimento, checkpoint 6.3

Status: approved_later. Fonte: conversa local de 2026-10-05.

## Aprovação verificável

Após concluir o 6.2 e confirmar a reutilização de endereços, o usuário pediu:

> excelente! siga para a proxima etapa, Bro!!

A próxima etapa registrada nos planos é 6.3: conferência e aceite pelo atendente, vínculo operacional único e encaminhamento por item. O agente verificou a ausência de destinos homologados e apresentou a divisão abaixo. Pergunta: "Qual divisão corresponde à operação da Matriz após o atendente aceitar o pedido?" Resposta literal:

> Cozinha: pizzas, lanches, porções, caldos e sucos. Atendimento/separação: padaria, bebidas prontas e conveniência.

Pergunta: "Podemos usar ‘Aceitar pedido’ e, quando preço ou disponibilidade mudarem, bloquear o aceite com ‘Pedido alterado. Revise antes de aceitar.’, preservando o pedido enviado?" Resposta literal:

> Sim, usar esse botão e exigir revisão antes de aceitar.

## Recorte executável

1. Somente sessão real de atendente/gerente, autorizada para Matriz e modo Atendimento. Validar novamente perfil, atividade, unidades, versão e prazo no servidor. Nenhuma identidade do navegador substitui o operador autenticado.
2. Revalidar a sacola enviada contra os produtos/opções/complementos/disponibilidade atuais dentro da transação de aceite. Divergência bloqueia; não alterar preços, endereço, entrega, itens ou total do snapshot. Configuração posterior de entrega/cadastro aplica-se aos próximos pedidos, conforme decisões anteriores. Revisão negociada, recusa/cancelamento e correção comercial ficam no checkpoint próprio, sem ação fictícia ou sobrescrita silenciosa.
3. Criar um único pedido operacional privado por solicitação, com snapshot integral v2 já confirmado, destinos por item, versão aceita, ator real, modo, unidade e horário. Aceite é atômico e idempotente por vínculo único da solicitação; repetição/resposta perdida ou outro atendente recuperam o mesmo vínculo após autorização. Não criar venda, pagamento, estoque baixado ou preparo iniciado.
4. Destinos homologados: Pizzas/Lanches/Porções/Caldos e subcategoria Sucos de Bebidas → cozinha; Padaria/Bebidas prontas/Conveniência → atendimento e separação. Identificação usa categorias e subcategoria reais, sem heurística pelo nome comercial. Setor explícito existente incompatível ou classificação desconhecida exige revisão, sem descartar o item ou adivinhar uma rota.
5. Preservar solicitações/recibos/eventos de envio imutáveis. Guardar o vínculo e controle de conferência em campos opcionais próprios. Pedido operacional novo usa o contrato completo independente do carrinho legado v1, que não contém todas as retiradas por metade. Os endpoints legados não recebem os novos registros privados; não ampliar sua autorização ou alterar seu comportamento neste recorte.
6. Reutilizar detalhe, resumo, totais, hierarquia de leitura e Button canônicos. Mostrar destinos derivados e a ação aprovada Aceitar pedido, aguardando resposta real. Falha mantém a tela e usa "Erro ao conectar. Tente novamente." já existente. Sucesso indica o fato do aceite na própria área operacional; reabrir o detalhe recupera o vínculo do servidor. Sem novo diálogo de confirmação ou CTA intermediário.
7. Fila pendente deixa de listar pedidos aceitos; detalhe já aberto continua consultável. Cliente mantém Pedido enviado e somente o evento público de envio: aceite interno não se transforma em preparo nem gera comunicação ao cliente. Eventos operacionais ficam privados e auditáveis por operador/versão/horário.

## Evidências locais e preservação

- Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md, sequência 6.3/6.4 e visão do cliente: aceite separado de preparo/recebimento, primeira atualização no início real.
- Etapa 2, seções 4/6/8: snapshot completo, vínculo único, conflito de versão, atomicidade e autoria. DEC-CATALOGO-227 registra aprovação da estrutura.
- Etapa 3 e DEC-CATALOGO-229/239: autorização de Atendimento e sessão real.
- convex/catalog/bagResolver.ts e DEC-CATALOGO-242: disponibilidade e cálculo autoritativos, ingredientes e personalizações completos.
- convex/catalog/alvoradaCatalogData.ts: categorias homologadas e subcategoria Sucos; products.productionSector e bagResolvedItemValidator.productionSector são campos existentes.
- convex/venda/pedidos.ts: fluxo legado distinto, identificador de operador recebido e contrato v1; preservado sem usar esses endpoints como autorização do aceite privado.
- src/pages/catalog/_components/OrderTracking.tsx e CatalogChoicePrimitives.tsx: detalhe e hierarquia existentes; src/components/ui/button.tsx: controle canônico.
- %TEMP%/alvorada-acceptance248-before.json: linha de base da tarefa, arquivos antigos e protegidos, HEAD/branch/staging.

Executar testes isolados de autorização, versões, repetição/concorrência, snapshots, rotas, alteração de condições, revogação, falha/retry e UI. Build, lint e guard:all obrigatórios. Publicação somente no backend local dos previews após conferir preservação dos módulos/dados anteriores. Não usar pedidos comerciais, credenciais reais, recebimento, mensagem, staging, commit ou push para validar.
