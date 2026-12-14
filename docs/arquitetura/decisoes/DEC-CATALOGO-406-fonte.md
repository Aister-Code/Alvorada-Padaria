# DEC-CATALOGO-406 — Mídias clean e identificação de cliente/pedido

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Nesta conversa o usuário aprovou: “Aprovado, registre a nova decisão e implemente esse visual mais clean, com mídias no estilo WhatsApp e nomes vinculados ao cliente e pedido, tanto no problema quanto na solução do entregador, dia e noite.”

Referências locais fornecidas pelo usuário: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-80e7b8be-4b9d-48dd-8f28-7fd34c3a70f2.jpg (formulário atual com bordas sobrepostas e nome duplicado) e C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ad057ed1-c6ae-4418-9b00-9c07d6d9097c.jpg (espaçamento e simplicidade). A segunda imagem serve somente de referência visual; seus dados pessoais não serão copiados.

## Proposta aprovada e limites

- Problema e solução compartilham campo canônico sem moldura externa/pulso, espaçamento confortável, um campo discreto, barra de quatro ações e um botão principal identificado pela ação. Fechar é ação secundária. Vermelho continua reservado ao problema registrado ou erro.
- Prévias compactas canônicas: áudio com reproduzir/pausar, progresso e duração; fotos/vídeos em miniaturas que abrem visualização; baixar/remover no menu de opções. Sem nome técnico duplicado nem bordas aninhadas. Controles acessíveis e áreas de toque de ao menos 44 px, temas dia/noite.
- Nome persistido no transporte privado existente e usado no download: pedido, cliente, problema-entrega/solucao-entrega, tipo, data/hora America/Manaus e identificador único. Extensão original preservada, caracteres seguros e comprimento limitado. Título legível na tela independente do nome técnico. Usar number/customer do detail autorizado já existente; não inferir cliente desconhecido (usar sem-cliente). Manter nomes dos anexos antigos.
- A identificação pesquisável reside no fileName já persistido e nos vínculos existentes de pedido/unidade/finalidade. Não criar nova pesquisa global nem migrar registros antigos nesta tarefa.
- Implementar a apresentação nos componentes compartilhados, com adoção delimitada ao problema/solução de despacho e respectivos anexos/histórico. Demais consumidores conservam sua apresentação. Preservar áudio ou texto obrigatório, foto/vídeo complementares, permissões, autorizações, reintento/idempotência, cancelamento, transporte privado e HTTPS de DEC405/403/404. Sem comunicação externa, schema, deploy de backend, staging, commit ou push.

## Fontes de implementação e verificação

DispatchPanel.tsx detail fornece number/customer e finalidade; useReasonMedia.ts já reserva fileName no servidor; reasonMedia.ts persiste esse nome e reasonMediaApi.ts o recupera de Content-Disposition. ChatMedia.tsx controla o ciclo de URLs blob e acesso privado. Reutilizar esses caminhos. Contrato próprio e baseline antes de alterações funcionais; evidências locais em %LOCALAPPDATA%/AlvoradaERP/qa406. Testar nomes estáveis/únicos, cliente/pedido/finalidade/extensão, prévias/reprodução/remoção/download, problema/solução dia/noite e regressões; build, lint e npm run guard:all. Preview local existente atualizado por Vite; teste físico de microfone permanece a cargo do usuário.
