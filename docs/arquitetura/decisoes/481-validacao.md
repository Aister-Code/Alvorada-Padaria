# DEC-CATALOGO-481 — fila destacada e status sem repetição

Decisões utilizadas: DEC-CATALOGO-481, DEC-CATALOGO-480 e DEC-CATALOGO-476. Aprovação e critérios em [DEC-CATALOGO-481-fonte.md](DEC-CATALOGO-481-fonte.md). Linha de base capturada antes das alterações funcionais; mudanças anteriores foram preservadas.

## Resultado e elegibilidade

`OperationalQueuePicker` e `OperationalQueueBadge` reutilizam uma única classe de hierarquia: 15px na escala normal, seminegrito 600 e contador 400. Dimensões, cores, superfícies, foco, descrições acessíveis, indicadores de atualização e área de toque existentes permanecem. A escala de leitura multiplica esse mesmo valor. Contextos que já são títulos de seção, como os setores do WhatsApp, conservam sua hierarquia existente.

O destaque alcança os consumidores diretos dos seletores/selos comuns: Balcão/Mesas, recepção do catálogo, Caixa, Encomendas, Entregas e seu painel, Financeiro, Conferência, Produção e o contexto de seleção de Cancelamentos. Os setores do WhatsApp continuam com seus títulos de seção; nenhuma variante local foi criada.

Nas filas específicas de Balcão/Mesas, apenas a situação operacional equivalente é omitida. Quantidade permanece; a identificação da mesa/modalidade é preservada sem separador órfão. Todos do balcão, mapa/comanda, Histórico e contextos desconhecidos continuam mostrando a situação. Produção e catálogo não tinham a repetição literal: modalidade, setor e andamento dos itens continuam. Conferência e Financeiro mantêm seus subestados e fatos financeiros.

Em Entregas, o card canônico fornece a fila de origem ao detalhe. A caminho e Entregue só são omitidos na seção de entrega quando repetem essa fila. Aguardando recebimento, responsável, retorno, conclusão financeira, problemas e situações diferentes continuam visíveis. Não se altera o histórico nem o texto dos comandos. Uma ficha retida continua comparando sua situação atual com a fila original, conforme DEC480.

Pago, saldo pendente, Rascunho, cancelamento, revisão e estados desconhecidos nunca são removidos pela comparação contextual. A apresentação não calcula valores nem deduz pagamento ou andamento a partir da fila. Não houve alteração em consultas, mutações, backend, permissões, unidade, atribuição, itens, preços, etapas ou contadores.

## Verificação

- 295 testes aprovados em seis arquivos, incluindo 21 casos da DEC481. Regressão de card canônico, seletor, Balcão/Mesas, Entregas e pagamento. O relatório consolidado usa a regressão completa e a reexecução dos 35 testes do seletor após atualizar a expectativa de negrito para o seminegrito aprovado. Dados em `verified-tests.json`.
- TypeScript (`tsc -p tsconfig.app.json --noEmit --incremental false`), ESLint e Prettier dos arquivos permitidos aprovados. Nenhum novo teste espelha somente classes de estilo; os casos novos verificam omissão, diferenças, listas mistas, mesa e fatos independentes. A expectativa visual já existente do seletor foi atualizada para o peso aprovado.
- Componentes reais com dados em memória: desktop 1280 × 900, mobile 360 × 800, e mobile noturno com leitura ampliada em 320 × 800. Sem transbordamento horizontal. No desktop, a fila mede 15px/600, o contador 15px/400 e o título Balcão 22px/800. Quatro cards sem repetir Aberto; Pago e saldo pendente de R$ 80,00 continuam em suas posições. Capturas `desktop-day.png`, `mobile-day.png` e `mobile-night-large.png`.
- Teste funcional no mobile noturno: inclusão de Misto Quente de R$ 9,00 na pizza de R$ 60,00 do pedido isolado #000024. A ficha permaneceu expandida em Abertos com Em produção e total R$ 69,00. Abertos mudou 4→3 e Em preparo 0→1. Pago e saldo dos outros pedidos foram preservados. Evidências `retained-stage.txt` e `retained-stage.png`.
- O endereço habitual https://padaria.local:5173/ e os três módulos corrigidos responderam HTTP 200 com certificado validado. Nenhuma mudança de manifesto, worker, ambiente ou backend; nenhuma gravação em pedidos reais.

Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-fila-contextual-481`. Prévia: https://padaria.local:5206/.codex/qa/481-preview.html?theme=day&scale=normal. A prévia usa uma sessão nova em memória a cada carregamento; o sistema habitual usa os dados próprios existentes.

`npm run guard:all` é executado após esta documentação no estado final; `guard-all.log` registra baseline, decisões, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos. Auditoria em [481-auditoria.json](481-auditoria.json). Sem staging, commit ou push.
