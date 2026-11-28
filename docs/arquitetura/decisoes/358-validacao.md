# DEC-CATALOGO-358 — Execucao e validacao

Decisões usadas: DEC-CATALOGO-358, DEC-CATALOGO-357, DEC-CATALOGO-356, DEC-CATALOGO-354, DEC-CATALOGO-343 e DEC-CATALOGO-338. Fonte e aprovação dos dez pontos em DEC-CATALOGO-358-fonte.md.

1–2. Campos de endereço extraídos do cadastro para uma única fonte canônica CustomerAddressFields/ClientChoice. Cadastro pelo pedido usa authorize existente; acrescenta endereço no cliente/contexto correto, histórico cadastral com autor, proteção de versão e retry sem duplicação. Não muda destino/taxa do pedido antes da confirmação. Consumidor final compartilhado permanece protegido; endereço do presencial com contato identificado cria cadastro próprio. Zero/um/vários endereços apresentados conforme aprovação; endereço histórico idêntico ao cadastrado não gera seletor duplicado.

3–4. Lixeira só para várias linhas ativas, com concessão existente; última linha não abre exclusão paralela. Menu/título/CTA de cancelamento próprio seguem responsável e autorização configurados, mantendo solicitação para os demais e protocolos financeiros anteriores.

5–6. Aceitos removido da navegação diária; Em preparo inclui aceitos ainda aguardando trabalho. Aceite factual e API histórica conservados, sem gravar início/conclusão fictícios. Prontos inclui separação pendente e libera controle canônico de conferência/cestinhas dentro do pedido. Ao atribuir entregador deixa Prontos. Todos por setor e avisos reutilizam leitura existente.

7. Confirmação própria do entregador, autenticada e limitada à atribuição, antes da saída. Tabela orderDispatchConfirmations registra fato/autor/horário e hash de conteúdo/conferência/cestinhas/atribuição. Não altera versões/fatos de saída históricos. Retry devolve mesmo fato; mudança no pedido exige nova conferência. Saída bloqueada no servidor e UI sem confirmação vigente.

8–10. Linhas do tempo canônicas por setor, incluindo pagamento/saldo, devolução/recebimento pelo Embalo e acerto quando aplicável. Entregador pode devolver somente cestinha do pedido atribuído após entrega; não pode receber pelo Embalo, gerir números nem consultar fila geral. Confirmações financeiras reais, permissões e trava de finalização anteriores conservadas. Ícones são leitura; próximos sem ações antecipadas. Detalhes só montam ao abrir o chevron. Recursos/campos/copy comuns aos modos dia/noite; sem variantes equivalentes locais.

Testes antigos de cestinhas proibiam telefone em qualquer nível do resumo interno, incompatível com o contato já aprovado em DEC357. Mantida proibição no envelope e de CPF/credenciais em todo resultado; telefone testado explicitamente apenas no cardSummary autorizado. Nenhuma ampliação de acesso público. Demais asserções atualizadas somente onde dez pontos substituíram a apresentação anterior.

Provas e logs: qa358. Testes isolados; não usar pedidos reais para testar cobrança, exclusão, cancelamento ou entrega. Não afirmar inspeção visual real em celular ou teste físico de impressão. Ativação local somente após validação e backups completos na qa334; sem commit/push/HTTPS.

Validação automatizada: 844 testes aprovados — servidor/regras/entrega/cestinhas 154; filas/avisos/conferência 117; interface principal 172; interface complementar 124; regressões 155; catálogo/comprovantes 60; permissões/caixa 62. Tipagem do app/servidor, lint, formatação, build e guard:all aprovados. Testes de integração de UI usam limite de 30s nos grupos extra/regression para acomodar I/O/importações do host; os 24 casos da recepção passaram também isoladamente (43s totais). Asserções históricas foram limitadas à lista do Histórico para não confundir seus itens com o novo resumo visível do setor; controles continuam sem gravar dados ao expandir.

Auditoria de escopo: nenhum arquivo fora dos permitidos alterado, staging vazio, HEAD/branch e trabalhos anteriores preservados (source-audit.json).

Ativação local concluída em http://127.0.0.1:3210 após dry-run sem exclusão de índices, com codegen desativado. Cópias completas com arquivos em qa334/358-before-data.zip e qa334/358-after-data.zip. Comparação: 812 documentos antes/depois, todos os documentos preexistentes e identificadores das tabelas conservados. Uma tabela vazia nova (orderDispatchConfirmations); diferenças de metadados restritas ao seu registro em _tables e marcador generated_schema.jsonl igual a "uniform", conferido explicitamente. Nenhuma diferença sem explicação. Configuração, ambiente, schema e gerados mantidos pela ativação. Provas em activation-proof.json/export-comparison.json.

Endpoints novos instalados, com argumento fictício inválido rejeitado antes de qualquer mutação comercial; consultas com credencial fictícia recusadas. HTTP 200 em / e módulos App, OrderPaymentDetails, PaymentControl, OrderFulfillmentControl, DispatchPanel e CustomerAddressFields. Prova em endpoint-proof.json; isso não equivale a inspeção visual real no navegador/celular. Sem alterações comerciais de teste, commit, push ou publicação HTTPS.
