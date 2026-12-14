# DEC-CATALOGO-510 — validação

Recebimentos iniciais, inclusive parciais, e complementos passam a integrar o histórico operacional. Cada valor é extraído do snapshot imutável do próprio evento financeiro, com forma, responsável, data/hora e observação. Não se recalcula saldo passado com o total atual; não há novo recebimento criado para compor a leitura.

## Abrangência

Balcão/PDV, Mesas/comandas, Delivery/recepção e Encomendas/comercial usam a mesma composição cronológica nos históricos abertos, incluindo financeiro, alterações, correções, retornos, impressões e fatos datados de produção. Fontes mantêm consultas autorizadas, detalhes, mídias, filtros e ações. Correções pesquisadas fora do pedido continuam no resultado próprio, sem mistura com fatos de outro pedido. O acompanhamento normal de etapas e a visão pública do cliente mantêm a sequência original.

## Conferências

- 595 testes aprovados em 22 arquivos. Incluem parciais e complementos com valores diferentes, registros legados, datas ausentes, empates, fontes intercaladas, atualização do topo, paginação antiga sem perdas, remoção de leitor duplicado, portal do menu, permissões de papel e unidade, jornadas, controles e temas dia/noite.
- TypeScript, lint dos arquivos autorizados e formato verificados. Os testes que possuíam expectativas da ordem antiga passam a verificar recentes primeiro; fixtures antigas de conferência/recebimento usam as etapas obrigatórias atuais, sem mudar regras de produção.
- Prévia mobile isolada: Pix de R$ 50,00 seguido de Pix de R$ 30,00. Histórico mostra R$ 30,00 acima de R$ 50,00 e preserva Pedido aberto abaixo. Ficha retorna com parcial acumulado R$ 80,00 e R$ 40,00 a pagar; Abertos continua 3 e Em preparo 0. Nenhum registro comercial foi alterado.
- Evidência: C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-historico-510/mobile-history.png. Relatórios de testes, baseline e logs estão na mesma pasta.
- Atualização apenas do backend local existente (127.0.0.1:3210), sem alteração de schema, APIs geradas ou mutações financeiras. Saúde HTTPS da rede local verificada com CA existente e certificado validado.
- npm run guard:all executado ao fechamento; resultado em guard-all.log na pasta de evidências. Sem commit, staging ou push.

Decisões utilizadas: DEC-CATALOGO-510 e bases DEC-CATALOGO-506 a DEC-CATALOGO-509.
