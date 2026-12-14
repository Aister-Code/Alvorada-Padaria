# DEC-CATALOGO-341 — Ficha operacional, impressão após aceite e tarefa de conferência

Status: approved_later. Data: 12/10/2026. Fonte direta: conversa desta tarefa.

## Aprovação verificável

O usuário apresentou as screenshots C:/Users/aiste/AppData/Local/Temp/codex-clipboard-4f75371b-9978-4ebc-86fb-6924f53cddd6.jpg e C:/Users/aiste/AppData/Local/Temp/codex-clipboard-c87bc417-5642-4aa4-8567-8f9931d1e67d.jpg. Pediu corrigir recorte do back/título, quantidade e Salvar alterações conforme padrão, Ajuda ausente, impressão para cozinha disponibilizada após aceite, mensagem enxuta com hierarquia de cores e explicação da tarefa de Conferência.

Foi apresentada a proposta numerada de nove itens abaixo. A resposta seguinte foi “implemente”. A autorização permite registrar esta decisão, contrato/linha de base, implementar e ativar somente no preview local com cópias verificáveis. Não autoriza novos recursos além desses itens, credenciais, dados reais, instalação de drivers ou publicação HTTPS.

## Nove itens aprovados

1. Abrir a ficha de edição fora do recorte do modal anterior, em tela cheia, com cabeçalho canônico: back inteiro, título legível, margens corretas e retorno ao rascunho preservado.
2. Preservar quantidade/kg e componentes canônicos do rodapé, alinhando Salvar alterações, valor e Ajuda integrada. A Ajuda interna reutiliza o apoio operacional existente do ERP; sem duplicidade no topo nem canal de cliente/WhatsApp inventado.
3. Abranger produtos comuns e pizzas de um/dois sabores, edição/inclusão autorizadas de Delivery, Balcão, Mesas, Caixa e PDV. Conferir consumidores públicos/sacola dia/noite e fontes normal/G; a extração de markup público só compartilha o mesmo controle visual aprovado.
4. Ícone de impressora no topo dos cards elegíveis desde o aceite/envio para produção. Reutilizar ficha de produção de 80 mm, conteúdo factual, especificações e observações. Imprimir independe de assumir/preparar/conferir, preserva autorização da unidade, versão, fingerprint, idempotência e evento de auditoria. Não concede Separação, não confirma preparo/pagamento/entrega nem cria conferência fictícia. Para pedido alterado, imprimir somente a revisão atual validada sem concluir a revisão física. Metadados de emissão devem distinguir quem imprimiu de conferidor ainda não definido.
5. Confirmação Pedido aceito em verde; nome/horário secundários. Aviso de trabalho pendente na cor canônica do setor, com mensagem curta Separação e conferência a assumir. Não repetir encaminhamento no card nem mudar estado administrativo/operacional por copy.
6. Conferência é uma tarefa criada no aceite; número refere-se ao pedido, modalidade Entrega não significa despacho; pode existir antes do preparo. Preservar essa regra e os bloqueios de preparo físico/conferência/cestinhas.
7. Explicitar Encaminhado por Ruth (ou remetente factual), com data/horário secundários. Mostrar responsável definido somente após assumir; destinatários e permissões existentes permanecem.
8. Um CTA principal Assumir e abrir, executando a atribuição autorizada e abrindo o pedido exato. Ver conferência secundário apenas navega. Informar impedimento revela o campo de motivo somente ao ser escolhido; motivo obrigatório, liberação do responsável e retorno à fila preservados. Não exibir Mais ações vazio.
9. Preservar fluxo aceitar, imprimir, assumir/separar/conferir, confirmar preparo/cestinhas e liberar. Aplicar apresentação às tarefas de Delivery/retirada, Balcão e Mesas sem substituir rótulos de PIN/Agenda/chat. Validar mobile/desktop, dia/noite, normal/G, foco/teclado, cancelamento/retorno do rascunho, autorização/conflitos, cópias locais e guard:all. Comunicar cada número concluído.

## Evidência técnica antes da edição

- OperationalDialog.tsx:55–75 transforma e recorta o conteúdo; OrderChanges.tsx:287/555 monta a ficha nele; PizzaBuilder.tsx:1644 e ProductSheet.tsx:572 usam tela fixa sem camada própria.
- CatalogPanelHeader.tsx fornece a grade 44px/minmax/44px e HeaderSurfaceBackButton canônico. PizzaBuilder.tsx:1682–1713 tem cabeçalho local; ProductSheet já usa o canônico.
- OperationalItemEditor.tsx:159/174, OperationalProductPicker.tsx:199/211 e OrderConfiguredItemEditor.tsx:236/254 não fornecem footerHelpControl. CatalogActionBar/CatalogItemQuantity, CatalogHelpTrigger dock/dockIcon público e DashboardHelpPanel são as fontes únicas de UI/Ajuda existentes.
- OrderConferenceBoard.tsx:300–373 monta ficha 80 mm via textContent; 433–444 mostra impressão somente após claim. fulfillment.ts:480–489/533–539/571/720 exige Separação e estado claimed para print. A nova autorização aprovada modifica somente esse gate, mantendo demais ações restritas.
- attendanceOrders.ts:180/206 e fulfillment.ts:256–280 criam tarefa pending e evento forwarded no aceite. central.ts:430–472 projeta tarefa; AdministrativeMessageDetail.tsx:224–249 tem dois CTAs principais e campo de motivo sempre aberto.
- check/release em fulfillment.ts:691–716 exigem preparo confirmado, checklist e cestinhas. Esses bloqueios não são alterados.
- AttentionCenterPanel.tsx:69–77 abre somente a fila da unidade. DTO order/conferenceLabel factuais e prop initialOrder do Board permitem abrir o pedido exato, sem interpretar título ou ler unidade não autorizada.
- AdministrativeArrivalNotice abre o assunto somente pelo clique; aceite não abre automaticamente o modal. Preservar avisos e ciência existentes.

DEC-ERP-336 continua fonte do formato físico; DEC-CATALOGO-341 aprova a nova localização e o gate de impressão. DEC-CATALOGO-340 continua fonte da edição/recálculo e dos cards; DEC-CATALOGO-338 mantém o chat nativo. Não editar auth/env/schema/gerados/receiptPrinting nem registros reais; sem staging, commit ou push.

## Cobertura do aviso de chegada

O item 5 aprovado abrange também o aviso de chegada após aceite. AdministrativeArrivalNotice.tsx e seu teste foram incluídos no contrato antes da edição, com prova de que ainda correspondiam aos hashes originais. A linha de base mantém integralmente suas 1410 entradas; somente metadados de escopo/contrato foram ajustados. Compartilhar a apresentação curta e cor de setor com modal/lista, sem novas consultas nem mudança de id, fingerprint, destinatários ou confirmação de ciência.

## Impressão não renova o assunto administrativo

A revisão identificou que o incremento de version/updatedAt ao imprimir um pedido ainda pending faria o mesmo trabalho reaparecer no aviso: a identidade existente da Central inclui a versão da conferência. Isso contradiz os itens 4 e 5 aprovados (impressão independente do trabalho e aviso enxuto sem repetição).

O ajuste necessário preserva todos os fingerprints/ciências existentes da Central, sem novas consultas, schema ou migração: imprimir valida a versão funcional e o fingerprint atual, mas não altera version/updatedAt nem estado/responsável/checklist/cestinhas da conferência. Registra evento e recibo idempotente. Eventos de impressão na mesma versão são identificados pelo fingerprint factual composto de conteúdo e operationId; replay seleciona o evento exato, mantendo compatibilidade com registros anteriores. Versões das ações de trabalho continuam incrementadas como antes. Validar Ciente → imprimir → mesma identidade/ciência/contagem, dois prints na mesma versão e replay sem duplicação. Essa correção elimina um efeito da nova impressão antecipada, sem alterar destinatários ou regras de operação.

## Consumidor real de Delivery/Aceitos

A QA real revelou que o item 4 aprovado precisa também de OrderTracking.tsx/test: CatalogReceptionPanel monta OrderHistoryPage nesse componente para as filas específicas, enquanto GroupedOperationalOrders cobre Todos. O card do pedido #000002 aceito em 12/10/2026 às 18:03 não exibiu impressora. Os dois arquivos foram incluídos antes de editar, com hashes originais verificados, preservando todas as 1410 entradas da linha de base. Compartilhar o mesmo ProductionPrintControl no slot de ferramentas internas, após aceite e fora de cancelados/público, sem criar novo controle, consulta eager ou permissão. Esta inclusão concretiza o item 4 já aprovado, sem novo recurso.
