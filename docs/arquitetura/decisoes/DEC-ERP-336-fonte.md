# DEC-ERP-336 — Ficha da cozinha em papel de 80 mm

Status: approved_later. Data: 11/10/2026. Fonte direta: conversa local desta tarefa.

## Aprovação verificável

O usuário pediu: “cancele o preview, apenas verifique se foi configurado o icone de mensagem para responder ao cliente e se tem icone de impressora para imprimir o pedido para a producao”.

Na verificação, foi informado: “Impressão para produção: configurada na Conferência. Ao expandir e assumir o pedido, aparece o ícone de impressora com ‘Imprimir ficha da cozinha’. A ficha contém número do pedido, itens, quantidades, detalhes e cestinhas, quando numeradas. Abre a janela de impressão do navegador.”

Pendência comunicada: “a ficha da cozinha ainda usa formatação genérica. O comprovante do caixa já está formatado para 80 mm, mas esse mesmo formato ainda não foi aplicado à ficha de produção. A impressão física na Elgin i9 também precisa ser testada.”

O usuário aprovou em seguida: “implemetne conforme sua decisao”. Esta aprovação autoriza o ajuste de formatação identificado, sem ampliação do fluxo.

## Escopo limitado aprovado

Aplicar à janela existente da ficha da cozinha o padrão físico de DEC-ERP-322: papel de 80 mm, respiro interno de 4 mm por lado, Arial preta sobre branco, quebra de texto longo e altura calculada pelo conteúdo. Preservar número, revisão, origem, responsável, horário, cestinhas, quantidades, setores, detalhes e marcações da ficha atual, incluindo a instrução existente de conferência física.

Preservar botão e sua localização, abertura no clique, permissões, operação print auditada, bloqueios de versão e conteúdo e fechamento da janela em caso de rejeição. Construir dados com textContent. Imprimir não confirma preparo, pagamento, conferência ou entrega. Não instalar driver, alterar impressoras, enviar WhatsApp, publicar HTTPS ou testar pedidos reais. O teste físico de USB, papel e corte permanece pendente no notebook do caixa.

## Fontes técnicas locais

- DEC-ERP-322-fonte.md: Elgin i9, Windows 11, USB e bobina de 80 mm, diálogo do navegador.
- DEC-CATALOGO-311-fonte.md: ficha de produção e confirmação física separadas.
- src/pages/operations/receiptPrinting.ts: padrão canônico de 80 mm, 4 mm e cálculo de altura.
- src/pages/operations/OrderConferenceBoard.tsx: função print existente e seus dados factuais.
- convex/operations/fulfillment.ts e fulfillment.test.ts: operação print e proibição de liberar preparo incompleto.

Registrar contrato e linha de base antes da edição funcional. Sem staging, commit ou push. Validar impressão com conteúdo fictício, segurança dos dados, bloqueios e guard:all.
