# DEC-CATALOGO-482 — chevron junto do horário

Decisões utilizadas: DEC-CATALOGO-482, DEC-CATALOGO-481, DEC-CATALOGO-480 e DEC-CATALOGO-476. Aprovação, referência visual e limites em [DEC-CATALOGO-482-fonte.md](DEC-CATALOGO-482-fonte.md). Linha de base capturada antes das alterações funcionais; mudanças anteriores foram preservadas.

## Implementação

`OperationalOrderHeading` oferece um destino imediatamente após o horário factual. `OrderSummaryCard` transporta apenas o botão de expansão para esse destino enquanto a ficha interna está expandida. O destino fica dentro do grupo de data/horário, que conserva a mesma linha. O menu permanece separado na primeira linha. O mesmo componente atende Balcão, Delivery, filas de Mesas, Encomendas e os demais consumidores internos que já possuem identificação e expansor.

Ao recolher, o controle retorna ao local original, inclusive junto do valor na ficha limpa do Balcão. A ativação por teclado restaura o foco no botão em sua nova posição; `aria-expanded`, `aria-controls`, área de toque, bloqueio durante operação e estado da consulta permanecem. Só o expansor se move: o destino de comandos de retorno continua na navegação original. Cabeçalhos sem metadados preservam o controle existente; não se inventa data. Rascunhos continuam sem expansão. Comandas abertas diretamente continuam sem receber um controle novo.

Uma classe canônica compartilhada remove fundo, borda e sombra dos controles discretos do cabeçalho e mantém o contraste dia/noite. O menu integrado da ficha conserva sua orientação, conteúdo, permissões e alertas. Menus de edição e outros controles fora desse contexto mantêm sua configuração. Ícones de 20px usam traço 2,5; alvos e foco continuam com 44 × 44px. O anel de foco de teclado continua acessível.

No Balcão, a linha de situação vazia deixa de reservar espaço quando não contém texto nem selo financeiro. O destino do selo permanece montado para que Pago ou saldo pendente possam aparecer normalmente. Etapas diferentes e dados atuais da ficha retida continuam conforme DEC481/480. Itens, descrição, observações, total, ações, Histórico e fluxo de negócio permanecem.

## Validação

- 423 testes aprovados em oito arquivos: card canônico, menu de ações, Balcão/filas de Mesas, conta/comanda de Mesas, Delivery, Encomendas, acompanhamento operacional/público e pagamento. Dez casos novos verificam localização, unicidade, retorno de foco, identificação de Mesa, preservação de Encomenda/Delivery, ausência de data inventada e ausência de expansor novo na comanda.
- TypeScript (`tsc -p tsconfig.app.json --noEmit --incremental false`), ESLint e Prettier dos arquivos permitidos aprovados. A fixture visual final usa a chave de despacho canônica e os campos de endereço fictícios já utilizados nos testes de Delivery.
- Consultas nativas da prévia retornaram quatro pedidos de Balcão e um em cada caso de Mesas, Delivery e Encomendas. Conferência com os componentes reais em mobile 360 × 800; Balcão noturno com leitura ampliada em 320 × 800; Balcão e Encomendas em desktop 1280 × 900. Nenhum transbordamento horizontal nas capturas.
- Em todos os quatro módulos, o expansor expandido está contido no grupo de data/horário e mede 44 × 44px. No Balcão mobile, horário e chevron têm o mesmo centro vertical; o botão começa logo após o texto. O menu fica em outra posição horizontal, com fundo transparente e borda de 0px. Ambos os ícones usam traço 2,5. A linha de situação vazia tem `display: none`; há 12px entre o fim do controle e o início do bloco de itens.
- Menu real aberto e fechado sem executar operação, com retorno de foco ao acionador. Expansão e recolhimento também foram realizados por Enter no desktop: o foco acompanhou o botão, a hora simples voltou na recolhida e a data factual reapareceu na expandida. Pago e saldo pendente dos demais cards permaneceram visíveis; nenhum comando comercial foi executado.
- O endereço habitual https://padaria.local:5173/ e os três módulos corrigidos responderam HTTP 200 com certificado validado. Nenhuma mudança de backend, ambiente, manifesto, worker, permissões ou dados de pedidos reais.

Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cabecalho-expansao-482`: `regression.json`, `source-checks.json`, `fixture-checks.json`, `shortcut-https.json` e capturas/medidas de `balcao-mobile`, `mesas-mobile`, `delivery-mobile`, `encomendas-mobile`, `encomendas-desktop`, `balcao-night-large` e `balcao-desktop`.

Prévia com dados em memória: https://padaria.local:5207/.codex/qa/482-preview.html?section=balcao&theme=day&scale=normal. O parâmetro `section` também aceita `mesa`, `delivery` e `encomenda`. Cada carregamento abre uma sessão isolada; gravações comerciais são bloqueadas.

`npm run guard:all` é executado após esta documentação no estado final; `guard-all.log` registra baseline, decisões, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos. Auditoria em [482-auditoria.json](482-auditoria.json). Sem staging, commit ou push.
