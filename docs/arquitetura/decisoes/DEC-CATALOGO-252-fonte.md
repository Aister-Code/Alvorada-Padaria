# DEC-CATALOGO-252 — Pedido na identificação visível

Status: approved_later. Fonte verificável: pedido literal nesta conversa, após DEC-CATALOGO-251, em 2026-10-05.

## Aprovação literal

“ao inves de protocolo, creio que o termo pedido seria mais adequado, correto? liste os elegiveis e ajuste, por gentileza”

## Elegíveis e escopo autorizado

1. Confirmação de envio: src/pages/catalog/page.tsx:3817 na baseline.
2. Lista de Meus pedidos: OrderHistoryPage em src/pages/catalog/_components/OrderTracking.tsx:150,155.
3. Detalhe/linha do tempo do cliente: OrderDetail no mesmo componente, linha 322.
4. Cards e detalhes de Recebidos, Em preparo, Prontos, Entregas e Histórico no Delivery, e demais acessos ao mesmo componente compartilhado.
5. Fila e detalhe da Produção: src/pages/production/CatalogWorkPanel.tsx:134,139,195.
6. Fila e detalhe da Separação: o mesmo CatalogWorkPanel, com sector atendimento.

Trocar apenas o texto visível e os nomes acessíveis de “Protocolo #000001” para “Pedido #000001”. Reutilizar os componentes atuais sem alterar classes, layout, número, identificadores técnicos protocol/requestId/orderId, contratos, backend, dados, auditoria, permissões, estados ou fluxos. Manter decisões anteriores e etapas futuras. Atualizar somente expectativas de texto dos cinco arquivos de testes afetados, sem inventar novos testes para esta alteração de copy.

## Fontes e proteção

- Mensagem literal acima autoriza a mudança de nomenclatura.
- DEC-CATALOGO-251-fonte.md: central Delivery e nomenclatura do Cardápio.
- DEC-CATALOGO-249-fonte.md: filas/setores canônicos.
- DEC-CATALOGO-246-247-fonte.md: Meus pedidos e detalhe compartilhado.
- DEC-CATALOGO-244-fonte.md: confirmação de envio.
- %TEMP%/alvorada-pedido252-before.json: conteúdo anterior, hashes, HEAD, branch e staging.

Backend/schema/configurações e todos os demais arquivos estão protegidos. Sem staging, commit, push, pedidos, vendas, pagamentos ou mensagens de teste no ambiente comercial.

## Validação prevista

Executar os testes existentes afetados, TypeScript/build, lint e guard:all. Comparar cada arquivo de aplicação com a baseline para provar que somente sete textos foram alterados; conferir protegidos, configurações, HEAD, branch e staging. Conferir o preview desktop e LAN servido sem criar dados comerciais.

## Resultado final

Concluídos os seis elegíveis: confirmação de envio, lista Meus pedidos, detalhe/linha do tempo do cliente, cards/detalhes de todas as abas do Delivery, Produção e Separação. Os três componentes de aplicação tiveram somente sete trocas exatas de texto, incluindo os nomes acessíveis; cinco testes existentes tiveram apenas as expectativas de copy atualizadas. Identificadores técnicos, número, histórico, backend, regras e layout preservados.

Validação: **74 testes em 5 arquivos**, TypeScript/build, lint e guard:all aprovados. A rodada inicial terminou com exit 1 e incluiu somente quatro arquivos/49 testes aprovados no JSON, sem falhas de asserção; o arquivo customerContext ausente foi executado separadamente e passou. Nenhum código/teste foi alterado entre as rodadas. Conferência HTTP dos três componentes em desktop 5173 e LAN/mobile 5174: seis respostas 200 com a nova copy, sem Protocolo. 1297 arquivos protegidos, duas configurações, decisões anteriores, HEAD, branch e staging vazio preservados. Nenhuma alteração no backend nem operação comercial de teste; sem staging, commit ou push. Build mantém o aviso anterior de chunk. Evidências: %TEMP%/alvorada-pedido252-tests.json, alvorada-pedido252-customer-tests.json, alvorada-pedido252-preservation.json, alvorada-pedido252-preview.json e alvorada-pedido252-proof.json.
