# DEC540 — Validação

Decisão usada: DEC-CATALOGO-540, preservando a DEC539.

- 179 testes dirigidos distintos aprovados, incluindo três destinos (Delivery, Mesas e retirada), pagamento parcial preservado, autoria, invalidação de receita, troca de sessão/fila/busca, comanda aberta e retorno para correção. Relatórios intermediários preservados.
- Suíte ampla comparada às fontes originais sem substituir arquivos: 217 testes comparados; 66 falhas já presentes na baseline permanecem fora do ajuste, sem regressão nova após repetições isoladas. Mocks antigos não foram relaxados.
- ESLint aprovado. Typecheck global não concluiu: limite de memória de 768 MB, saída 134; não contado como aprovação.
- npm run guard:all: aprovado (saída 0).
- Backend local atualizado em http://127.0.0.1:3210, sem código gerado, sem exclusão de índices e sem Git push.
- Atalho HTTPS https://padaria.local:5173/ serve os três componentes novos com HTTP 200; CA local e TLS validados. O aparelho físico não foi controlado.

## Conferência dos elegíveis

- [x] Delivery do catálogo e do PDV: preparo → Enviar para conferência → Prontos → Liberar para entrega → Entrega.
- [x] Último pedido abre no destino autorizado, expandido pelo nome, com a orientação luminosa existente. Havendo outros pedidos, permanece na origem.
- [x] Contadores gerais, sem usar busca ou primeira página como prova de fila vazia.
- [x] Preparo conferido e Conferido com ID/nome de quem efetivamente registrou a ação, no cabeçalho recolhido e expandido.
- [x] Checklist de recebimento independente, mantendo quadrados, personalizações, produtor discreto e divisórias da DEC539.
- [x] Entregador em controle único, incluindo escolha inicial e alteração, mantendo gates de troco, impedimentos e acesso.
- [x] Balcão e Mesas pelo fluxo compartilhado; liberar para retirada/serviço preserva as próximas ações e não paga nem encerra a comanda.
- [x] Encomendas preservam programação, prazo, recebimentos e os nomes próprios das etapas. Consultas agregadas não perdem pedidos ao avançar uma etapa.
- [x] Resposta tardia não move outra sessão, fila ou busca alterada. Pedido retornado para correção reaparece pelos fatos atuais.
- [x] Mobile: Em preparo 1 → 0, Prontos 0 → 1; depois Prontos 1 → 0, Entrega 0 → 1, conferidos no navegador.
- [x] Mobile 320 px/noite: largura de conteúdo 294 px e largura visível 294 px, sem transbordamento lateral.

Baseline DEC540 idêntica à capturada; contrato e baseline DEC539 arquivados integralmente. Arquivos sem relação preservados, HEAD igual, staging vazio. Sem commit ou push e sem alteração de pedidos reais para QA.

Evidências: C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-ficha-540.

## Complemento — liberação antiga e ficha selecionada (03/11/2026)

- Leitura somente do pedido de catálogo #000001 confirmou state released e liberação por Ruth; nenhum pedido real foi alterado para QA.
- Liberação antiga integra o resultado da mutação canônica à navegação. Falha, conferência inicial e liberação de Balcão/Mesas não antecipam a entrega física. Gates de revisão, versão, entregador e troco preservados.
- Detalhe atual da seleção repassado à primeira página, cursores seguintes e continuação do PDV, incluindo filas iniciais. O cartão antigo não fica retido em Prontos após a mudança de etapa.
- 22 testes dirigidos aprovados; comparação somente de leitura das fontes anteriores reproduziu oito falhas, todas resolvidas nas fontes atuais. ESLint aprovado. Guard:all aprovado (saída 0).
- Atalho https://padaria.local:5173/ entrega os dois componentes corrigidos com HTTP 200 e TLS/CA validados. Aparelho físico não controlado.
- Contrato, baseline DEC540, HEAD e staging preservados; sem commit ou push. Backend e regras financeiras sem alterações neste complemento.
- Evidências adicionais: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-540/legacy-followup.
