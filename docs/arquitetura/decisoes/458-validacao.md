# DEC-CATALOGO-458 — cobertura final de quantidades

Decisões usadas: DEC-CATALOGO-458 e DEC-CATALOGO-457, preservando DEC-CATALOGO-454 e DEC-CATALOGO-456.

## Checklist das dez lacunas auditadas

| Grupo                                          | Implementação                                                                                                             | Conferência                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 01 Acompanhamento e detalhe                    | `ItemLinhaDetalhe`, drawer e progresso reutilizam a fonte compartilhada; kg vem do snapshot.                              | Casos reais de componente nos dois temas: 01, 09, 10, 0,250 kg e 1,000 kg.                                     |
| 02 Adicionais das fichas completas             | `preparationRecipe` forma adicionais numéricos como 02 un. Bacon.                                                         | Receita testada sem mutar o snapshot nem observação livre.                                                     |
| 03 Adicionais de pedidos anteriores            | Carrinho, preparo presencial, painel de produção, conferência e ficha de impressão formatam os números de seus snapshots. | Revisão antiga renderiza 02 un. Queijo; campos originais preservados.                                          |
| 04 Resumos do Caixa                            | `briefItemSummary` usa 01 un. e +01 item, com metadados de peso disponíveis.                                              | Testes da projeção compartilhada e do formatador.                                                              |
| 05 Encomendas                                  | O resumo de produtos usa a mesma fonte pura; preserva kg do snapshot atual ou anterior.                                   | Testes integrados de Encomendas e fonte única de apresentação.                                                 |
| 06 Novos registros do atendimento              | Inclusão, preparo, retirada e alteração de quantidade passam a gerar o formato aprovado.                                  | Testes do histórico de PDV e atendimento. Mensagens antigas não são reescritas.                                |
| 07 Conferência e entrega                       | Divergências, itens conferidos e entregues usam 01 un.; leituras e novas impressões recebem adicionais formatados.        | Teste de integração compara byte a byte o fingerprint presencial anterior e verifica que os dados não mudaram. |
| 08 Impressão de produção                       | A fonte compartilhada substitui o multiplicador de quantidade; adicionais de novas fichas também são padronizados.        | Testes do documento de 80 mm; sem impressão física nesta tarefa.                                               |
| 09 Comprovante                                 | Quantidade como 01 un.; permanece o operador matemático entre quantidade e preço.                                         | Testes de escaping, totais, pesos, pagamentos e nota livre preservados.                                        |
| 10 Progresso e componente anterior do WhatsApp | Contagens 01/02 itens e sem posto; painel antigo usa a mesma fonte, sem alterar a tela ativa de Conversas.                | Testes de progresso, compilação e auditoria das ocorrências remanescentes.                                     |

## Fonte única e compatibilidade

`convex/catalog/saleQuantity.ts` contém os formatadores puros de quantidade e contagem; `catalogQuantityPresentation.ts` os reutiliza na interface. Valores numéricos, cálculos, identidade das linhas e preços não foram alterados.

Há representação com x exclusivamente para reconstruir a revisão histórica interna da conferência presencial. `buildItems(true)` conserva os mesmos campos, sua ordem e textos anteriores ao formar o fingerprint. A lista visível usa `buildItems()` com o padrão novo. Esse cuidado impede que uma mudança de copy invalide uma conferência já realizada.

Textos livres e registros já armazenados permanecem literais; o operador matemático do comprovante permanece. Não houve migração de pedidos ou alteração financeira.

## Escopo e evidências

Contrato `.codex/current-task.yaml`, tarefa `completar-quantidades-un-458`. Baseline e originais foram guardados antes das edições em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa458-implementation/`. A extensão pontual para o renderer de preparo presencial foi registrada antes de editá-lo, com cópia da etapa intermediária e recaptura do baseline. A auditoria externa final compara também com a linha de base original da tarefa.

Preview `.codex/qa/458-mobile.html?frame=day&mode=audit`: componentes reais com dados fictícios e gravações externas bloqueadas; alternância Dia/Noite, PDV e Mesa 12. Não equivale a teste visual de todas as telas autenticadas.

Os resultados dos testes, TypeScript, ESLint, guards, auditoria de ocorrências e atualização do backend local constam dos arquivos de evidência desta tarefa. Nenhum staging, commit ou push Git foi realizado.

## Resultados finais

- 523 testes distintos exercitados em 29 arquivos. Após a rechecagem da expectativa antiga de retirada no PDV, 516 aprovados e sete falhas anteriores: quatro testes ainda chamam a numeração de cestinhas retirada do fluxo; dois usam a autorização antiga de correção; um encerra delivery sem a conferência exigida. A comparação com cópias anteriores reproduziu as mesmas sete falhas, sem falhas novas. Evidências `tests-all.txt`, `tests-final-recheck.txt`, `test-baseline.txt` e `baseline-comparison.json`.
- Os testes novos verificam o formato nos dois temas, adicionais estruturados, snapshots e notas intactos, kg, valores numéricos e identidade byte a byte da revisão de conferência anterior.
- TypeScript aprovado (`typecheck-final.txt`); ESLint dos fontes alterados, novos testes e preview sem erros ou avisos (`lint.txt`).
- `npm run guard:all` aprovado, incluindo fonte, decisões, escopo e staging vazio. Auditoria externa contra a linha de base original: nenhum arquivo protegido ou fora do contrato alterado; branch e HEAD preservados.
- Varredura de fontes de produção em `src` e `convex`: zero ocorrências inesperadas do formato antigo. Três ocorrências classificadas como compatibilidade interna de fingerprint e uma como multiplicação de preço no comprovante (`quantity-audit.json`). Textos livres/históricos não são convertidos.
- Backend do preview confirmado como instância local já existente em 127.0.0.1:3210 e sincronizado com sucesso, sem reiniciar o serviço, sem geração de código e sem publicar em nuvem (`backend-local-result.json`). O CLI retirou o seletor CONVEX_DEPLOYMENT de `.env.local`; a restauração desse seletor local foi declarada no contrato e utiliza o nome da mesma instância verificada, mantendo as URLs do preview.
- Capturas `mobile-dia-topo.png`, `mobile-dia-adicionais.png`, `mobile-noite-topo.png` e `mobile-noite-adicionais.png` mostram componentes reais de acompanhamento, peso, revisão antiga e progresso em viewport de 320 px. O preview é isolado; não foi feita uma operação financeira ou impressão física.
