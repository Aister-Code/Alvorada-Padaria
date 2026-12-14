# DEC-CATALOGO-320 — Acompanhamento com etapas visíveis

Status: approved_later. Aprovação direta do usuário em 2026-10-09: “excelente! implemente no modo dia e noite, com numeracao sequancial para acompanhar a execucao aqui, blz? existe algum outro elegivel que vc considera interessante tbm implementar (em todo o sistema)?”

## Fonte aprovada

Pedido anterior: “a linha do tempo para acompanhamento do pedido poderia ser com aqueles passos jah na tela, e cada etapa concluida ficaria laranja. como vc sugere a tele nesse caso? use o skill visualize para me mostrar”.

A proposta exibida é preservada em `fontes/320-linha-tempo-aprovada.html`, variante **Linha vertical**, recomendada na resposta e selecionada pelo usuário. Fonte original verificável: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/acompanhamento-etapas-laranja.html.

## Sequência autorizada

1. Mapear os acessos e registrar contrato/linha de base.
2. Usar os fatos públicos registrados para o progresso: enviado, aceito, preparo, separação e conferência, pronto, a caminho, entregue. Cancelamento interrompe o fluxo; ausência de fato não conclui etapa nem fabrica horário.
3. Componente canônico de linha vertical: concluídas laranja e check; atual em andamento com relógio e superfície suave; futuras neutras. Mesma geometria em dia/noite, tipografia e escala AA do catálogo. Destaque conciso do estado atual.
4. “Seu pedido” e acompanhamento aberto após envio reutilizam o componente. Informações completas dentro de “Detalhes do pedido”, recolhido; total permanece visível usando o primitivo financeiro canônico. Alterações/cancelamentos continuam visíveis fora do detalhe. Sem alterar envio, preços ou pagamentos.
5. Retirada no balcão reutiliza o mesmo componente, substituindo a logística final por “Pronto para retirada” e “Retirado”. Produtos sem rota de cozinha não ganham preparo fictício; conferência só é concluída por liberação registrada. Pedidos legados sem conferência não ganham uma conferência fictícia.
6. Validar fatos, autorização, atualização de consulta, cancelamento, retirada, temas e larguras mobile. Executar guard:all. Comunicar conclusões por número.

## Evidências de comportamento preservado

- `convex/catalog/tracking.ts`: projeção pública de estado, isolamento por contexto e unidade; estado separating depende de prontidão física e conferência ainda não liberada.
- `convex/catalog/preparation.ts:369`: início/prontidão são fatos registrados; a passagem do tempo não os produz.
- `convex/operations/fulfillment.ts:676`: release depende de itens preparados e conferidos, cestinhas numeradas e ausência de impedimentos.
- `convex/catalog/attendanceOrders.ts:155`: aceite, rotas efetivas e conferenceRequired registrados.
- `convex/operations/dispatchContracts.ts`: saída/entrega têm fatos departed/delivered.
- `src/pages/catalog/_components/CustomerOrdersSheet.tsx`: painel integral e navegação sequencial canônicos.
- DEC-CATALOGO-317/318/319: total acessível, tema e cabeçalhos compartilhados.

Os históricos internos de atendimento, conferência, entregas, mesas/balcão e caixa são **candidatos adicionais**, para avaliação separada. Esta aprovação implementa o acompanhamento do cliente; preserva os eventos privados, responsabilidades e ações de cada setor.

Uma projeção pública de leitura pode condensar fatos já existentes. Não expõe autoria privada, IDs técnicos, dados de outros clientes ou credenciais. Não modifica schema, estoque, transições operacionais, cobrança ou permissões.
