# DEC452 — Etapas 01 e 02 do atendimento presencial

Decisão aplicada: DEC-CATALOGO-452. Preservadas DEC443, DEC444, DEC446, DEC449 e DEC451. A proposta aprovada foi arquivada integralmente em `452-proposta-aprovada.html`; as páginas 03–07 não foram implementadas nesta tarefa.

## Resultado

- O mapa canônico usa mesas ativas, grupos e fichas autorizadas reais. Identificação da mesa vem primeiro, fichas ocupadas mostram seu saldo agregado quando informado, sem trocar a fonte da ocupação pelo resultado da busca. Filtros por ambiente e situação e preferência Lista/Grade permanecem disponíveis.
- Uma única ficha abre diretamente; várias fichas usam linhas com cliente, protocolo e saldo. A abertura de ficha usa o Consumidor final real do cadastro, se disponível, e mantém escolha/cadastro no seletor existente. Abrir uma tela não grava nem inicia uma ficha automaticamente. O acesso ao PDV sem mesa foi preservado.
- A conta aberta é uma apresentação optativa do OrderSummaryCard, compartilhada entre o mapa e o detalhe de Servidos, sem alterar os demais consumidores. A lista de itens usa OperationalSaleReceipt, mantendo observações, escolhas, retiradas/adicionais e valores. A quantidade não repete o marcador. O toque mantém a identidade e os editores canônicos; detalhes completos do produto ficam sob demanda.
- Total e ações aparecem abaixo dos itens. Histórico e acompanhamento são acessados pelo menu vertical. Contatos, método escolhido, impressão e sua classificação factual preliminar/encaminhada foram preservados no contexto. A observação técnica identificada permanece íntegra na consulta original e no histórico, sem ocupar a superfície de atendimento.
- Receber consulta a elegibilidade autorizada e delega ao recebimento existente, preservando o modo financeiro e o bloqueio de fechamento durante gravação. Pagamentos parciais mostram o recebido e o saldo sem conceder acesso a quem não o tem. Não foram alteradas regras financeiras, schema, preços, dados de pedidos ou credenciais.
- Pendências e mudanças em curso conservam os handlers e alertas existentes. Não há ciência, resolução ou pagamento implícitos ao navegar. Comanda sem consumo mantém a DEC443.

## Validação

Evidências externas em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa452-implementation/`.

- `before.json`, `previous-task.yaml` e `previous-baseline.json`: estado anterior preservado; o contrato DEC452 e a linha de base oficial foram registrados antes das alterações funcionais.
- `tests-final.log`: 110 testes aprovados em cinco arquivos — mapa/contas, página Presencial, cartão canônico, itens compactos e encaminhamento ao recebimento. Os testes de apresentação substituída foram atualizados para o acesso contextual, mantendo as verificações de escopo, idempotência, versão, erro, ocupação e ausência de gravações ao consultar.
- `tests-integration.log`: menu de ações aprovado junto à primeira rodada de integração; identificou duas expectativas antigas da navegação/apresentação, corrigidas na rodada de 110 casos. A tentativa inicial com processos separados encontrou limite de inicialização de workers; a execução com uma thread concluiu normalmente.
- `tests-initial.log`: consumidores anteriores do cartão, itens e editor de linha também foram verificados; alterações de apresentação ficaram identificadas na rodada inicial e não substituíram validações de negócio.
- `types-final.log` e `lint-final.log`: TypeScript sem erros e ESLint sem erros ou avisos. `format-final.log`: arquivos alterados formatados, sem modificar a cópia da proposta aprovada.
- Preview `/.codex/qa/452-mobile.html`: componentes reais, dados demonstrativos em memória e bloqueio de gravações externas. O modo direto `?frame=day` oferece alternância dia/noite; a moldura permite conferir 320, 360 e 390 px. Nenhum pedido ou recebimento real foi alterado pelo QA.

O `npm run guard:all` passou: linha de base, decisões/fontes, copy, escopo, protegidos, staging vazio, catálogo e primitivos. A conferência no navegador confirmou mapa e conta sem transbordamento lateral em 320 px, lista de duas fichas na Mesa 12 e abertura local com Consumidor final. O retorno de uma única ficha usa o mapa diretamente, evitando uma tela idêntica intermediária. A opção Abrir outra ficha permanece no menu da mesa.

`tests-navigation-final.log` registra 68 testes aprovados após o ajuste final do retorno da ficha. `final-scope.json` confirma que os 24 arquivos alterados pertencem à lista autorizada, sem alterações externas, staging ou mudança de branch/HEAD; a proposta arquivada tem o mesmo hash da fonte aprovada. Screenshots `mapa-dia.png`, `conta-dia.png` e `conta-noite.png` registram o resultado mobile. Histórico e acompanhamento foram abertos no navegador; a observação original segue disponível sob demanda e a consulta de correções não aparece repetida. As datas demonstrativas foram ajustadas no adaptador isolado. A consulta financeira permanece canônica; nenhum recebimento real foi executado.
