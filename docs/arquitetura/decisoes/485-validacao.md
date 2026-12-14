# DEC-CATALOGO-485 — validação

Decisões usadas: DEC-CATALOGO-485, DEC-CATALOGO-484, DEC-CATALOGO-482 e DEC-CATALOGO-480.

## Resultado

O expansor canônico de OrderSummaryCard aciona o controlador de rolagem quando abre manualmente uma ficha operacional. Balcão, Mesas, Delivery, Encomendas e demais consumidores equivalentes herdam a regra. O controlador aguarda itens/ação, foco, teclado e geometria estável; usa a área real dos contêineres, visualViewport e rodapé de etapas. Preserva o acompanhamento dos dados reativos posteriores à gravação da DEC-CATALOGO-484.

Recolher cancela explicitamente a revelação pendente, inclusive por click assistivo sem pointerdown. Fechamento por estado/retorno ao resumo também cancela. Não há disparo na montagem, atualização normal, abertura automática por props ou resumo público; não há deslocamento sem CTA disponível. A posição já adequada fica preservada. Não se força a posição do navegador quando a própria contração do conteúdo reduz o limite natural de rolagem.

O total já existente recebe identificação semântica, sem duplicação ou mudança visual. O controlador considera o total visível mais próximo antes da ação, inclusive se só o total estiver encoberto. Mostra total e CTA juntos quando o conjunto cabe; se exceder a área útil, preserva a prioridade do CTA inteiro. Nenhuma alteração de layout, cores, fontes, copy, controles, dados, preparo, pagamento, permissões, etapa ou contadores.

## Prova visual

Prévia isolada em http://127.0.0.1:5210/.codex/qa/485-preview.html . Usa componentes reais e reutiliza o transporte/funções em memória da prévia 484, sem tocar pedidos reais. Expandido o pedido #000022, localizado abaixo de outros cartões, sem rolagem manual após o click. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-expansao-cta-485.

- Mobile 360 × 700, dia: ficha começou em y=296. Após expandir, o contêiner moveu apenas 97px; total em y=526,25–567,25 e CTA em y=579,25–623,25. Rodapé começa em y=635. Foco permaneceu em Recolher pedido #000022. mobile-dia.png e mobile-dia.json.
- Mobile 360 × 700, noite e leitura ampliada: total em y=523,03–566,67 e CTA em y=578,67–622,67, acima do rodapé em y=635. Foco preservado. mobile-noite.png e mobile-noite.json.
- Expansão e recolhimento dos quatro layouts canônicos são verificados funcionalmente nos dois temas, inclusive recolher antes de estabilizar e ativação assistiva. O resumo público continua no fluxo canônico de botão único.

## Validações

199 testes únicos aprovados em seis arquivos, sem somar a repetição da suíte corrigida. verified-tests.json consolida tests.json e summary-repair.json por nome de caso/arquivo. Inclui 18 testes do controlador, 76 da ficha, 59 de alterações, 33 de comanda/Mesas, quatro de Delivery e nove de Encomendas. A fixture do novo teste público foi ajustada ao botão único que esse fluxo realmente fornece; as asserções operacionais e os prazos originais foram preservados. Sem falhas pendentes.

TypeScript completo, ESLint dos arquivos permitidos, Prettier e npm run guard:all aprovados. guard-all.log confirma baseline/escopo, decisões ativas e fontes, protegidos preservados, staging vazio, fonte do catálogo e primitivos canônicos.

## Atalho da rede local

https://padaria.local:5173/?v=485 confirmado na interface 192.168.1.160: aplicativo, expansor e controlador retornaram HTTP 200 com conteúdo novo e validação TLS ativa, usando a CA local existente. Serviço de nome local já ativo (PID 4636), sem necessidade de reativar ou instalar inicialização. mobile-health.json registra a conferência. A URL base e o atalho existente permanecem; o celular deve reabrir o aplicativo para carregar a versão atual.

Sem alteração de backend, banco, ambiente, manifesto, worker, certificados, firewall ou credenciais. Baseline sujo e cópias anteriores preservados em pre-task.json, baseline.json e before/. Sem staging, commit, push ou operações em pedidos reais.
