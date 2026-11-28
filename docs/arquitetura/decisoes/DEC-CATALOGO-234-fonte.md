# DEC-CATALOGO-234 — Aprovação visual e preparação do envio confiável

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Aprovação e continuidade

Após a implementação dos rótulos do fechamento na DEC-CATALOGO-233, o usuário respondeu:

> aprovado, proximo passo

A resposta aprova o ajuste anterior e autoriza iniciar o próximo ponto do checklist de fechamento. O plano vigente identifica a etapa 5 como persistência confiável, evitando duplicidade e apresentando número/sucesso somente após gravação. As etapas 2 e 3 aprovadas exigem solicitação do cliente antes do aceite do atendente, contexto seguro, frete confirmado e dados próprios.

## Checkpoint desta tarefa

Iniciar 5.1 com inspeção local e mapa verificável das dependências: rascunho atual, contexto de cliente/unidade, cotação, preços/personalizações, solicitação idempotente, aceite e compatibilidade com pedidos existentes. Registrar o que pode ser reaproveitado e o que falta antes da conexão pública. Não escolher detalhes de negócio, métodos de identificação, durações ou regras de frete sem a fonte necessária.

O código verificado requer operador na abertura de pedido e seu fluxo de confirmação libera produção. Nome/telefone locais não fornecem contexto privado autenticado. Assim, não conectar essas mutações ao visitante, criar operador fictício, confiar em operador/unidade enviados pelo navegador, consultar endereços por telefone ou habilitar envio parcial.

Pergunta de definição enviada nesta tarefa:

> Para confirmar o frete antes de enviar o pedido, como prefere começar a identificar as exceções ao padrão de R$ 3,00?

Opções apresentadas: gerente configura taxas por bairro/localidade e cálculo por distância fica para depois; ou já calcular pela distância, com faixas definidas pelo gerente. A pergunta não constitui aprovação de nenhuma alternativa. Sem resposta, não aplicar taxa definitiva para todos os endereços, classificar rural por palavras ou ativar mapas.

Resposta literal recebida durante o checkpoint:

> todo endereço definido por rua ou avenida, que nao seja por linha, chacara, lote, br ou ro deve ser 3,00 (mas deixar um campo especifico pro gerente marcar se o cliente é de zona rural, após o recebimento do pedido feito com taxa de 3,00 - assim no proximo pedido jah estara como cinco reais apesar do endereço.

A resposta define R$ 3,00 para rua/avenida sem as identificações rurais citadas e uma marcação gerencial de condição rural, aplicada aos próximos pedidos por R$ 5,00. Não altera o valor de um pedido já recebido. A resposta não esclarece o primeiro pedido já identificado por Linha/Chácara/Lote/BR/RO, nem o alcance da marcação quando o cliente tem vários endereços. Não deduzir essas duas regras.

Perguntas complementares enviadas: "Se o endereço já vier escrito como Linha, Chácara, Lote, BR ou RO, qual taxa deve aparecer no primeiro pedido?" e "Quando o cliente tiver vários endereços, a marcação rural deve valer para qual deles?". Alternativas: R$ 3,00 até marcação ou R$ 5,00 desde o primeiro; somente endereço marcado ou todo o cadastro. Aguardar respostas antes de aplicar as partes dependentes. O checkpoint permanece documental.

`Fechamento-Etapa-5-Envio-Confiavel.md` registra evidências e ordem de construção. A implementação do fluxo público terá contrato próprio após resolver suas dependências e definições necessárias. O checkpoint 5.1 não representa envio operacional implementado nem conclusão da etapa 5.

## Preservação e validações

Contrato `checkout-reliable-submission-foundation-234`, DEC-CATALOGO-234. Antes `%TEMP%/alvorada-checkout234-before.json`, vinculado à prova da DEC-CATALOGO-233, verificada antes das edições. Somente documentos e governança permitidos. Código, backend, schema, configurações, clientes, pedidos, imagens, dependências, fontes anteriores, HEAD, branch e staging preservados.

Executar `npm run guard:all` e comparação integral dos hashes fora do escopo; prova `%TEMP%/alvorada-checkout234-proof.json`. Sem chamadas de escrita ao backend, staging, commit ou push. Não apresentar os testes do checkpoint anterior como validação de funcionalidade nova nesta tarefa documental.
