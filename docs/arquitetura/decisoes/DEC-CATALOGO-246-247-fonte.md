# DEC-CATALOGO-246/247 — Rótulos do fechamento e telas do checkpoint 6.2

Fonte: conversa local de 2026-10-05, após a conclusão do checkpoint 6.1.

## DEC-CATALOGO-246 — Ajustes pedidos nos screenshots

Pedido literal:

> *Campos obrigatorios poderia ficar abaixo de fechar pedido, o que vc acha?
> Precisa escrever endereço abaixo de endereço de entrega? pois o campo jah vai ter o segundo plano sugestivo?
> pode seguir para o proximo passo

Evidências locais: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0a93ecd0-e4cd-4c74-a894-2978e342d550.jpg e C:/Users/aiste/AppData/Local/Temp/codex-clipboard-80a2da8c-5fb1-41d7-bd09-b98246a5033b.jpg. O primeiro mostra a indicação abaixo de Seus dados; o segundo mostra Endereço de entrega seguido de Endereço acima do input.

Mover a indicação para o cabeçalho, imediatamente abaixo de Fechar pedido durante o formulário. Ocultar somente o rótulo visual redundante do logradouro, conservando label acessível, placeholder, aria-required, associação à indicação e asterisco no título Endereço de entrega. Nome, celular, número, bairro e demais campos conservam seus rótulos/regras. Não altera validação ou cadastro.

## DEC-CATALOGO-247 — Conexão das telas aprovadas no 6.2

O mesmo pedido autoriza seguir para o próximo passo, identificado no fechamento anterior como checkpoint 6.2. Fonte anterior verificável: DEC-CATALOGO-245-fonte.md, aprovação literal “entendi, entao faremos conforme sua orientacao. pode seguir”. O plano Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md, linha 10, prevê cards, detalhe/snapshot e eventos reais.

Implementar Meus pedidos como lista própria paginada, com protocolo, data, modalidade, total e situação pública. Pedidos atuais são todos em andamento; não fabricar anteriores encerrados ou fases inexistentes. Detalhe reutiliza resumo/totais, reconstrução da composição e primitivas do catálogo; leitura dos dados efetivamente enviados, incluindo personalizações por metade. Linha do tempo mostra apenas eventos com horários gravados. Pedido enviado continua a única etapa pública atual. Não exibe estado interno de espera ao cliente.

Conectar a aba Pedidos existente no Atendimento à fila da Matriz, em ordem de chegada; nome, protocolo, modalidade, data e valor no resumo, snapshot e eventos no detalhe. Credencial real do provider e perfil/unidade válidos são requisitos; consultas do backend revalidam a autorização. Preservar conversas e outras operações legadas. Fila e detalhe são de consulta; aceite, encaminhamento, preparo, recebimento, novidades não lidas e mensagens continuam nos checkpoints seguintes. Não inserir controle inoperante para antecipar essas funções.

Reutilizar HeaderSurfaceBackButton, CatalogChoicePrimitives, CheckoutReviewSummary/CheckoutReviewTotals e helpers receiptBagProduct/getBagReviewSections. O frame reproduz a fonte canônica da sacola; lista reutiliza card/borda/cores e alvo de toque de 44 px. Copy funcional já existente: Meus pedidos, Em andamento, Pedido enviado, Protocolo, Entrega, Retirada no balcão, Carregando..., Nenhum pedido em andamento, Erro ao conectar. Tente novamente., Tentar novamente, Acesso não autorizado. Faça login novamente. Paginação usa Carregar mais, ação técnica descrita pelo histórico paginado aprovado. Linha do tempo é o termo aprovado pelo usuário.

Consulta de histórico não depende de lastRequestId no armazenamento, não altera sacola, última confirmação ou tentativa pendente. Pendência anterior mantém o caminho de recuperação 5.6. Sair, troca/revogação de credencial, resultado null e falha de autorização não conservam conteúdo privado visível. Key de contexto/pedido separa subscriptions e seleção; erro remove a árvore privada e permite nova tentativa. Não recuperar pelo telefone/protocolo. Não criar conta, pedido comercial, login operacional, pagamento ou mensagem durante QA.

## Preservação e validação

Contrato checkout-tracking-ui-247 e baseline congelada em %TEMP%/alvorada-tracking247-before.json. Backend inteiro, schema, dados, configurações, produtos/imagens e operações da 5.6 protegidos. Mudanças mínimas na abertura de Meus pedidos e nos rótulos; testes de layout, paginação, detalhe, privacidade/revogação/seleção e ausência de alteração da tentativa/sacola. Executar regressão, build, lint e guard:all; comparar hashes dos arquivos protegidos e staging vazio. Inspeção visual com fixtures isoladas. Sem commit ou push.
