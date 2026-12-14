# DEC-CATALOGO-511 — validação

Check antes de Parcial no resumo e na ficha expandida. Histórico operacional agrupado pelo dia factual, recente primeiro, com horário, ação e responsável; detalhes preservam datas completas, mídias, personalizações e ações. Pago continua exclusivo da quitação.

Busca geral por itens atuais e anteriores, nome aproximado, celular, protocolo e data de atividade, com intervalo opcional, unidade e papéis autorizados. Inclui Balcão/PDV, Mesas, Retirada/Delivery e Encomendas. Paginação temporal com fronteira por fonte evita publicar resultado antigo antes de fonte ainda não concluída. O retorno preserva consulta, período, páginas e rolagem, inclusive quando a transferência remove a ficha de origem.

Transferir atendimento aparece no menu único de pedidos nativos elegíveis do Balcão: Mesa disponível com escolha explícita, Retirada ou Delivery com endereço e taxa real configurada. Preserva protocolo, cliente, itens, personalizações, recebimentos, estado físico do preparo, conferência, permissões e histórico. Não cria nova venda nem duplica itens. Transferência registra origem e destino no histórico. Itens ainda não confirmados continuam em rodada própria. Encomendas não é destino de transferência.

O leitor presencial protegido não foi alterado. A seleção da origem é encerrada antes da mutação. No histórico do destino Delivery, a leitura autorizada em operations/orderTransfer preserva os eventos nativos e versões canceladas, reutilizando a apresentação canônica. A revisão automática recusou ampliar o contrato para os leitores protegidos; a solução permaneceu integralmente nos arquivos previamente autorizados.

## Verificações

- 492 testes aprovados em 17 arquivos relevantes: busca aproximada/data/item, paginação/empates, composição temporal, recebimentos, preservação da navegação, mesas, alterações e transferência/idempotência/unidade/papel. Relatórios individuais em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-historico-transferencia-511.
- Verificação exploratória adicional: 49 testes de conferência legados; as 10 falhas são idênticas na baseline e na versão atual. Comparação em legacy-baseline-comparison.json; nenhuma regra financeira ou expectativa legada foi relaxada.
- TypeScript da aplicação, lint dos arquivos autorizados e formato aprovados. npm run guard:all aprovado após regularização explicitamente autorizada; logs types.log, lint.log, format-check.log, guard-approved.log e guard-final.log na pasta de evidências. Os 492 testes permanecem válidos: nenhum arquivo de implementação foi alterado na regularização.
- QA visual mobile 360 dia e 320 noite/ampliado; pesquisa waster encontra Aister; histórico Pix 30 acima de Pix 50; parcial 80 e saldo 40. Transferência de Balcão para Delivery mantém o mesmo pedido, total 123 com taxa cadastrada de 3, parcial 80 e saldo 43; preparo não é antecipado. Retorno mantém pesquisa e atualiza modalidade/fila. QA usa convex-test em memória, sem registros comerciais reais.
- Backend local 127.0.0.1:3210 atualizado com sucesso. Schema validado; oito índices adicionais de leitura, sem remoções ou novos campos financeiros. Nova busca instalada e rejeitando credencial fictícia inválida. Rede local https://padaria.local:5173/?v=511 conferida após a atualização, com seis verificações HTTP 200 e CA/certificado existentes validados; resultados em deploy-local.log, backend-readiness.json e lan-health.json. Zero mutações comerciais de teste. A conferência visual usa QA isolada em 127.0.0.1:5227.
- Baseline preservada; sem staging, commit ou push.

Decisões: DEC-CATALOGO-511 e bases DEC-CATALOGO-506 a DEC-CATALOGO-510.

## Regularização aprovada

Em 31/10/2026 o usuário respondeu “Autorizar somente esses quatro arquivos”. Regularizados exclusivamente src/pages/dashboard/_components/OperationalDialog.tsx, src/pages/dashboard/_components/OperationalDialog.test.tsx, src/pages/presencial/page.test.tsx e src/pages/catalog/_components/OrderTracking.test.tsx. Contrato original reconstituído com hash idêntico antes da mudança; preservados todos os hashes das entradas originais, captura inicial, HEAD, branch e demais proteções. Cópia integral anterior e evidência em baseline-before-approved-regularization.json e approved-regularization.json. Nenhum leitor backend protegido foi liberado. Guard aprovado, staging vazio, atualização local concluída.
