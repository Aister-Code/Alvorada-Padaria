# DEC-CATALOGO-435 — A corrigir: lista enxuta e acompanhamento

## 435.01 — Lista e menu

Somente a apresentação A corrigir recebe o menu canônico em orientação vertical. Mantém cliente, pedido e origem, sem rótulo de setor executor sob o motivo. O menu possui Acompanhamento e o Histórico existente. Outros consumidores mantêm orientação horizontal e comportamento anterior por padrão.

## 435.02 — Agrupamento e acompanhamento

Um motivo normalizado com a mesma ação, pedido, origem, estado relevante e exigência de autorização produz um acesso visual. Os setores podem diferir. Estados ou autorizações diferentes, motivos diferentes, pedidos distintos e registros sem vínculo factual não são unidos. Cada ocorrência original permanece no Acompanhamento; não há fusão, exclusão, ciência, reencaminhamento ou solução de registros.

O contador permanece por pedido. No exemplo de três ocorrências dos pedidos #000001 e #000002, o resumo mostra dois pedidos e a lista mostra um acesso por pedido; o Acompanhamento do #000001 conserva duas ocorrências. A regra anterior de outros painéis e o tratamento de espelhos automáticos permanecem.

Acompanhamento usa diálogo canônico e fatos do mesmo snapshot autorizado: item quando registrado, motivo, setor executor, pessoa designada, pessoa substituída quando os IDs diferem, situação, remetente e data disponível. Destinatário individual ausente aparece como Não definido. Não usa remetente, gerente ou responsável de conferência para preencher executor ausente. Nenhum estado de disponibilidade é inferido.

Os nomes são projetados a partir do recipient já gravado nas correções visíveis ao operador. O snapshot mantém a autorização e o isolamento anteriores. Nenhum schema, sessão, PIN, papel, atribuição ou dado operacional foi modificado. Histórico e ação de abrir a correção conservam os handlers tipados existentes. Fechar Acompanhamento retorna à lista. Se o registro sair do snapshot, os dados antigos deixam de aparecer.

## Validação

- 112 testes aprovados em seis arquivos: agrupamento sem mutação e ações distintas; menu canônico nas duas orientações e padrão anterior; lista, Acompanhamento, substituto, ausência de pessoa, histórico, retorno e bloqueios dia/noite; projeção de nomes factuais, isolamento por unidade e leitura sem alteração; central administrativa e autorizações. Log: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa435/tests.log`. Não houve testes omitidos ou falhas nessa rodada.
- Tipos/build e lint registrados em `qa435/types.log`, `build.log` e `lint.log`. Formatação e guard obrigatório `npm run guard:all` registrados em `prettier-final.log` e `guard-final.log`. Prova de escopo em `scope-proof.json`.
- Prévia `.codex/qa/435-mobile.html` usa componentes reais, dois documentos em largura móvel de 390 px, viewport responsivo real e temas próprios em cada documento. A lista foi aberta em dia/noite, o menu vertical conferido e o Acompanhamento aberto com as duas ocorrências preservadas. Imagens: `qa435/a-corrigir-dia-noite.png` e `acompanhamento-dia-noite.png`. São dados demonstrativos com gravações bloqueadas; nenhuma sessão de usuário foi utilizada na prévia.
- Funções atualizadas somente no backend local já em execução, 127.0.0.1:3210, sem reiniciar, alterar schema ou gerar API. `qa435/backend-applied.log`. Credencial fictícia continua recusada; hashes de pedidos, solicitações, conferências, seus eventos e ciências foram comparados antes/depois em `local-validation.json`.
- Contrato/baseline anterior preservados em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa435`. Branch/HEAD, staging vazio e trabalho anterior preservados; apenas arquivos autorizados nesta tarefa podem diferir da captura inicial. Nenhum commit ou push.

Decisões usadas: DEC-CATALOGO-435, DEC-CATALOGO-434 e DEC-CATALOGO-432. Não ampliar o padrão nem avançar para Agenda antes da conferência humana desta entrega.
