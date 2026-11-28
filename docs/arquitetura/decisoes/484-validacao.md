# DEC-CATALOGO-484 — validação

Decisões: DEC-CATALOGO-484, DEC-CATALOGO-483, DEC-CATALOGO-482 e DEC-CATALOGO-480.

## Resultado

O controlador compartilhado de OrderSummaryCard revela a ação principal existente somente após persistência aprovada nos editores canônicos. A edição de consumo não registrado de Mesa usa o mesmo sinal após updateLine bem-sucedido. A janela de acompanhamento espera fechamento dos diálogos, foco, teclado e geometria estável, considera visualViewport, contêineres de rolagem e rodapé de etapas. Acompanha também a atualização reativa posterior à resposta HTTP. Move somente a distância necessária; não move se o CTA já cabe, ao cancelar, em falha ou solicitação ainda pendente. Nova interação ou desmontagem encerra o acompanhamento. Não altera foco, expansão, etapa ou regras comerciais.

A borda inferior da última linha de OperationalSaleReceipt é removida apenas quando há Adicionar itens imediatamente depois. O host real do botão controla essa regra na ficha, restrita à lista atual; histórico e outros resumos não recebem a remoção. A revisão canônica também aplica a regra no fim da lista seguida de inclusão. As divisórias entre produtos e do cabeçalho permanecem. Comanda nativa, Delivery e Encomendas mantêm bordas onde não existe essa adjacência. Seus editores e ações principais compartilham a mesma regra de rolagem, quando elegíveis.

## Evidência visual

Prévia isolada: http://127.0.0.1:5210/.codex/qa/484-preview.html . Usa páginas e componentes reais com funções e dados em memória, sem gravação em pedidos reais. O nome padaria.local não resolveu no navegador da conferência; a demonstração usa exclusivamente loopback. Endereço e configuração do aplicativo/atalho https://padaria.local:5173/ preservados. Nenhuma alteração de backend, ambiente, certificado, manifesto, worker ou banco.

Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-rolagem-cta-484:

- Mobile 360 × 700, dia: lista longa, Adicionar itens → Bolo churros → revisão → Salvar alterações. Sem rolagem manual após salvar. CTA entre y=520 e 564; rodapé começa em y=635. Total atualizado R$ 130,00; Abertos=4 e Em preparo=0. Bordas dos três produtos: 1px, 1px, 0px. mobile-inclusao.png e mobile-inclusao.json.
- Mobile 360 × 700, noite e leitura ampliada: após editar quantidade, CTA entre y=576,70 e 620,70; rodapé em y=635. Foco continuou no item editado. mobile-noite.png e mobile-noite.json.
- Desktop 1280 × 900: CTA já visível antes e depois, sem deslocamento dos contêineres. Captura reenquadrada em 900 × 900 para mostrar a ficha inteira na superfície do navegador, desktop-dia-900.png; medidas antes/depois em desktop-dia.json. O padrão de cores, fontes e controles foi preservado.

## Validações

337 testes únicos aprovados em 11 arquivos, considerando o último resultado de cada caso e sem somar repetições filtradas. Relatório verified-tests.json na pasta de evidências. TypeScript completo, ESLint dos arquivos permitidos e formatação aprovados. npm run guard:all aprovado (guard-all.log), incluindo baseline, decisões ativas, escopo, protegidos, staging vazio, fonte do catálogo e primitivos canônicos.

Quinze testes do controlador cobrem deslocamento mínimo, viewport/rodapé, diálogos, teclado, dados reativos tardios, foco, falta de ação, interação e desmontagem. Os editores cobrem sucesso, erro, pendência e cancelamento; regressões incluem Balcão, comanda/Mesas, Delivery, Encomendas, menu e revisão compartilhados. Os casos com falha transitória de executor/prazo foram isolados. Apenas a última repetição da navegação preexistente DEC441 recebeu testTimeout=20000 no comando do executor; terminou em 1027ms, abaixo dos 5000ms originais. Nenhum teste do repositório teve prazo aumentado, nem asserção ou espera funcional relaxada.

A fixture de diálogo dos testes de OrderChanges passou a expor seu retorno real para testar cancelamento. Não foram enfraquecidas verificações de negócio, autorização, conflito, preparo, pagamento ou contadores. Tentativas anteriores com falhas de início do worker, limites de execução ou STACK_TRACE_ERROR foram preservadas nos logs para auditoria.

Linha de base suja registrada antes da tarefa. Arquivos preexistentes fora do escopo e staging preservados. Sem staging, commit, push ou alteração de pedidos reais.
