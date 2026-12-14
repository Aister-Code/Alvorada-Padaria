# DEC-CATALOGO-623 — Cabeçalho alinhado dos itens em preparo

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-623, atualizar o contrato e implementar conforme o Visualize, com cabeçalho alinhado e sem o texto de itens prontos acima dos CTAs. Valide e atualize o mobile pra eu conferir no Redmi.”

## Fontes

- Visualize aprovado em C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-em-preparo-cabecalho-simetrico.html, SHA-256 74282D14A487D0F1F6A8E57448AA73264A0117F1FE8311FBDE5381C46EF1E259.
- Print codex-clipboard-4e3bebaf-0e24-4498-8f0d-db3d22d63f12.jpg nesta conversa e o pedido de alinhar os três elementos do cabeçalho e retirar o texto de itens prontos acima dos botões.
- DEC-CATALOGO-622, src/pages/catalog/_components/OrderSummaryCard.tsx, src/pages/catalog/_components/orderCardSurfaces.css e src/pages/operations/PaperPreparationChecklist.tsx.

## Escopo

- Na ficha expandida de Em preparo do Delivery mobile, agrupar Itens do pedido e o contador à esquerda, alinhando o texto dos dois no mesmo eixo vertical. Centralizar o seletor de preparador à direita na altura do conjunto.
- Reutilizar o botão canônico com apresentação discreta e manter a atribuição de cada item, a conferência e as permissões existentes.
- Após a conferência, atualizar o contador e habilitar a ação de envio conforme o estado real. Retirar a mensagem redundante de itens prontos acima dos botões nessa ficha.
- Preservar os estados e orientações da conferência de recebimento, das outras etapas e dos demais modos de venda.
- Validar os estados pendente e conferido, os temas claro e escuro e larguras mobile. Atualizar a prévia HTTPS usada no Redmi.

## Refinamento aprovado nesta conversa

“os textos dos ctas eu aprovo, mas a linha dos horarios eu prefiro que fique na linha do pedido, com divisorias e espacos proporcionais, assim economizamos espaço. ok? pode implementar apenas essas duas ajustes”

- A proposta dos rótulos está em C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/delivery-recolhida-horario-e-tempo.html, SHA-256 B2314AABD5BD51BDAE0C3878CFA1D04E6DEE2595CB7710C0349FAAB65A5D9EB0.
- Usar os rótulos completos Adicionar itens e Enviar para conferência em uma linha por botão, com a tipografia de 12 px da proposta e respeito à escala de texto. Abaixo de 340 px, empilhar os botões para acomodar os rótulos completos.
- Conservar o horário e o timer na linha do número do pedido. Separar os três campos com divisórias verticais discretas e espaçamento proporcional. Esta aprovação substitui a segunda linha de horários demonstrada na proposta.
- Aplicar a apresentação na ficha mobile de Em preparo, reaproveitando os controles canônicos e os valores existentes.

## Rótulo aprovado nesta conversa

“ao inves da palavra frete, substitua por entrega, tudo bem?”

- Usar Entrega como rótulo do valor da entrega no demonstrativo das fichas recolhida e expandida. Reutilizar o componente canônico OrderFinancialBreakdown.
