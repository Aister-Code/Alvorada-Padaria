# DEC-CATALOGO-333 — Validação da implementação

Implementação da proposta aprovada de pedidos expansíveis dentro das filas internas. Autorização explícita do usuário: “Autorizar DEC-CATALOGO-333 e a implementação aprovada”. Referências mantidas: DEC-CATALOGO-332 (setores e ações) e DEC-CATALOGO-331 (filas e consultas).

## Superfícies implementadas

1. Card canônico expansível e partes independentes, mantendo o botão legado das listas públicas.
2. Delivery/Atendimento e Todos: sequência no topo, detalhe inline, Pedido/Entrega/Pagamento independentes, observações importantes visíveis, ações autorizadas e histórico sob demanda.
3. Produção e separação dos pedidos do catálogo e presenciais: instruções e ações reais por item permanecem abertas no pedido selecionado.
4. Conferência e cestinhas: verificações físicas, volumes, numeração, impedimentos e liberações existentes preservados.
5. Expedição/entregas e caixa: destino, cobrança, saldo, troco, divergências e formulários críticos preservados; histórico expansível.
6. Balcão e mesas: identificação, retirada e rodada atual preservadas; comandas expandem na lista da mesa selecionada.

Um pedido selecionado por painel, retenção na página/origem ao sair da fila após ação, supressão da cópia em outro setor/página e manutenção das páginas já carregadas quando `isDone` muda. A consulta privada falha fechada por `TrackingBoundary`. Consultas de detalhe e histórico não montam em todos os cards recolhidos.

As etapas laranja dependem de fatos confirmados; nenhum horário ou responsável é inventado. O resumo da fila usa somente os fatos já disponíveis; a timeline real do pedido aberto e seu histórico apresentam os horários e responsáveis disponíveis. Preparo e separação paralelos não são tratados como uma obrigação de fila serial. Cancelamento e impedimentos continuam interrompendo o andamento.

## Conferência visual

Preview isolado com componentes reais e dados fictícios gerados por `convex-test`, sem conexão com pedidos reais e com mutações bloqueadas. O ERP real permaneceu na tela de login; não foi usado PIN de colaborador.

- Delivery agrupado: estados recolhido e expandido, dia/noite, fontes P/M/G em viewport 390 × 844; sem rolagem horizontal e sem botões aninhados.
- Card aberto em viewport 320 × 740 e 1280 × 900: sem rolagem horizontal e uma expansão selecionada.
- Pedido, Entrega e Pagamento expandem independentemente; observações continuam visíveis quando recolhidos.
- Timeline interna usa “Pedido recebido”; público mantém sua apresentação completa e preferência de tema existente.
- Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa333/` (`matriz-visual.json`, `card-dia-G.jpg`, `card-noite-G-visivel.jpg`). A captura visível noturna confirma o título do cabeçalho; a captura composta de página inteira omitia esse texto, embora o DOM e a captura do viewport o mostrem corretamente.

## Validações

- `npm run guard:all`: passou integralmente (contrato, fontes, decisões, escopo, arquivos protegidos, staging vazio, catálogo e primitivas), repetido no fechamento.
- Verificação TypeScript e lint dos arquivos alterados: passaram.
- Compilação completa final: passou. Saída fora do repositório em `qa333/build-final`.
- 185 testes aprovados nos componentes canônicos, acompanhamento público, Atendimento/Delivery, agrupamento/paginação, produção, conferência, cestinhas, entregas, caixa, balcão e mesas. Total consolidado sem contar repetições das mesmas suítes: 133 no relatório `consolidado-final.json`, 11 de mesas em `production-tables-final.json`, 18 de produção em `work-tests-corrected.json`, 20 de balcão e 3 de conferência na execução do colaborador responsável por essas superfícies.

As inicializações que excederam o tempo durante execuções simultâneas foram repetidas isoladamente. Dois testes antigos foram corrigidos: o público fornece a consulta canônica `customerProgress` e usa “Separação e conferência”; o detalhe presencial sem itens verifica os marcadores pendentes, em vez de procurar ausência da palavra “Concluído” no conteúdo recolhido da timeline. Ambos passaram sem alterar a apresentação pública nem concluir uma etapa desconhecida.

Os testes usam os fatos existentes do backend: aceite é uma etapa real, e a conclusão da cozinha não substitui a separação/conferência/liberação física. As expectativas antigas que supunham navegação para outra tela foram atualizadas para expansão/recolhimento, mantendo verificações de autorização, versão e bloqueios.

Sem mudanças de backend, usuários, PINs, permissões, preços ou pedidos reais. Sem staging, commit, push ou publicação HTTPS. A bancada herdada de produção com densidade de quatro cards permanece fora desta conversão e conserva seu controle Ampliar; as filas convertidas usam os componentes de itens com instruções visíveis.
