# DEC-CATALOGO-413 — Escolha em Prontos e alteração autorizada na Entrega

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário determinou: “Então deixe a escolha do entregador em Prontos, antes de encaminhar. Na Entrega, mostre o nome e Conferido e recebido, permitindo alterar o entregador quando autorizado. Registre a decisão e aplique dia e noite.”

Referência visual: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-f698b4ab-b934-48c1-9c93-38abfaa95753.jpg, cartão da Entrega mostrando Escolher entregador após os itens. A regra anterior de DEC389 já coloca a primeira designação após Pedido conferido e antes de Encaminhar à entrega; esta decisão retira a alternativa de primeira escolha nos controles da Entrega.

## Aplicação aprovada

- Conservar a escolha inicial no controle canônico de Prontos/Separação (OrderConferenceBoard/ConferenceConfirmation → CourierAssignment), com conferência atual, itens preparados, ausência de bloqueios e permissões existentes. Não encaminhar pela interface antes de uma seleção válida.
- DispatchRows deve usar DispatchControl no CTA dos pedidos já liberados, consultando o detalhe atual mesmo quando a lista ainda não contém a designação. Não oferecer primeira escolha na Entrega.
- DispatchControl exibe nome e Conferido e recebido enquanto elegíveis, preservando a sequência de DEC412, confirmação e transições posteriores. No cabeçalho Entregador, conservar CourierAssignment como edição somente se já há responsável, no estado permitido e para quem tem autorização atual.
- Sem responsável vinculado, reutilizar o estado factual Aguardando entregador. Não inventar nome, disponibilizar confirmação sem responsável, retornar etapa automaticamente ou migrar pedidos antigos.
- Aplicar no componente compartilhado, alcançando os consumidores equivalentes em grade/lista e dia/noite, sem nova variante visual local. Não alterar backend, permissões, validações, esquema, dados ou transporte.

Fontes locais: DispatchPanel.tsx (Control e DispatchRows); CourierAssignment.tsx (seleção/edição compartilhada); OrderConferenceBoard.tsx (choosingCourier, courierReady e expectedCourierVersion); testes OrderConferenceActions e dispatch; DEC-CATALOGO-389-fonte.md e DEC-CATALOGO-412-fonte.md.

## Segunda observação — proposta, sem aprovação de implementação

Na mesma mensagem o usuário perguntou se o botão poderia ser on/off, distinguindo conferido de recebido e abrindo motivo/problema e retorno em caso de não recebimento. Isso requer uma definição adicional dos fatos operacionais e da transição de recusa.

Sugestão apresentada: separar Conferido de uma escolha explícita Recebido / Não recebido, distinguindo pendente de recusado; Não recebido abriria motivo, mídias e setor responsável; somente salvar registraria a pendência. Retorno físico preservaria autorização gerencial e o ciclo de Correções → Corrigido → nova conferência. Essa proposta não integra a implementação desta decisão. Conferido e recebido permanece como confirmação atual; desligar um controle não desfaz um fato auditado.

## Validação e preservação

Capturar baseline antes de produto; testar ausência de primeira escolha e de consulta à escala na Entrega sem responsável, designação a partir de Prontos antes do encaminhamento, identificação atual apesar de lista desatualizada, recebimento único e edição autorizada/bloqueada conforme estado e perfil nos dois temas. Executar regressões dos consumidores canônicos, lint, build, formatação e npm run guard:all. Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa413 e resultados em 413-validacao.md. Sem staging, commit ou push.
