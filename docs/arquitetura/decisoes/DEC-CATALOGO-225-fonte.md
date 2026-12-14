# DEC-CATALOGO-225 — Etapa 1 documental do fechamento da unidade 1

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Aprovação e limites

O assistente apresentou um checklist de 12 etapas para o fechamento do pedido, começando por registrar o escopo aprovado, antes de construir a base operacional, permissões e telas. O usuário respondeu:

> perfeito! lembrando que os endereços cadastrados poderao ser do cliente e tbm ter a opcao de cadastrar mais de um endereço para entrega.
> vamos iniciar entao, qual a primeira etapa que construiremos apos o cliente clicar em finalizar o pedido? sugiro seguirmos o checklist de construcao de acordo com o enumerado acima, assim poderemos aprovar a cada etapa concluida, tudo bem?

A autorização inicia o checklist e acrescenta vários endereços por cliente. Nesta tarefa, ela se aplica somente à etapa 1: registro documental do escopo, sequência, limites e critérios de acompanhamento. Não autoriza executar todas as etapas futuras em uma única tarefa nem alterar o catálogo, schema, permissões ou regras financeiras agora.

## Contexto confirmado na conversa

- Inicialmente, somente a unidade 1 recebe pedidos pelo catálogo online. As demais operações e dados da unidade 2 continuam acompanhados; a expansão do catálogo ocorre posteriormente.
- O usuário escolheu: "Atendente confere e aceita antes de liberar para preparo".
- A informação mais recente sobre pagamento substitui a proposta inicial de cobrança online: "as maquinetas sao sipag e cielo. conferi agora com a proprietaria. pra iniciarmos mantendo o ritmo que esta na alvorada, bem simples, vamos manter as opcoes pagas na maquineta recebidos pelo entregador ou presencialmente (credito, debito, pix e dinheiro em maos). e deixemos a estrutura para no momento oprtuno fazermos integracao, tudo bem? o que vc avalia nesse sentido? o banco é a siccob". O nome da instituição é registrado como Sicoob, sem presumir habilitação de integração.
- O usuário solicitou: "o entregador deve confirmar o recebimento, assinalando de forma pratica ou em caso que houver algum problema no pagamento ou entrega ter como registrar tbm".
- Dinheiro recebido pelo entregador é prestado ao Caixa no retorno. Confirmação de recebimento, entrega e conferência do Caixa são registros distintos.
- O usuário informou: "inicialmente nao havera emissao de nota fiscal". A integração fiscal não pertence ao escopo inicial; não foi emitida avaliação de obrigação fiscal.
- O usuário informou que o plano de contas ainda não foi feito. Códigos de contas e departamentos não são inventados nesta tarefa.
- Dados, ações, correções e ocorrências devem ser comunicados, registrados e auditáveis. O design deve reutilizar o padrão aprovado do catálogo.

## Checklist aprovado e documento de acompanhamento

O checklist apresentado foi:

1. Registrar o escopo aprovado.
2. Organizar pedido, pagamento e prestação de contas.
3. Alinhar os acessos dos colaboradores.
4. Construir o fechamento para o cliente.
5. Garantir o registro do pedido.
6. Conectar atendimento, preparo e conferência.
7. Preparar a saída do entregador.
8. Criar uma confirmação prática no celular.
9. Disponibilizar "Registrar problema".
10. Concluir recebimento no balcão e prestação de contas.
11. Preparar financeiro e integração futura.
12. Harmonizar o design e validar a jornada.

O detalhamento e os checkpoints ficam em `docs/arquitetura/planos/Plano-Fechamento-Pedido-Unidade-1.md`. As etapas 2 a 12 continuam futuras. Propostas de copy, geometria, campos ou regras específicas precisam de referência aprovada e contrato próprio antes de entrar no código.

## Evidências locais verificadas

- `convex/schema.ts:422`: `clientes.enderecos` é um array opcional. A base comporta vários endereços, mas não demonstra que o catálogo público já oferece esse fluxo.
- `convex/schema.ts:349`: `pedidos.enderecoEntrega` armazena o endereço associado ao pedido.
- `convex/schema.ts:23`: campos atualmente disponíveis no endereço; não há identificador, apelido ou endereço padrão definido nesse objeto.
- `src/pages/catalog/_components/visitorContact.ts`: contato salvo localmente no navegador, sem comprovação de identidade do cliente.
- `src/pages/catalog/page.tsx:1072`: sacola em estado local. O fechamento ainda apresenta aviso de próxima etapa.
- `convex/venda/delivery.ts:85` e `convex/venda/delivery.ts:110`: saída e entrega registradas como eventos. Não há confirmação estruturada de recebimento ou fluxo de ocorrência nesse arquivo.
- `src/pages/acompanhamento/_components/FilaEntregaTab.tsx:69`: interface usa somente saída e confirmação de entrega.
- `convex/caixa/vendas.ts:25`: fechamento atual exige pedido entregue e gera venda. Estados de entrega e pagamento precisam ser separados em etapa posterior.
- `convex/operators/manage.ts:7`: perfis aceitos ainda não incluem Delivery.
- `docs/arquitetura/MOP-Matriz-Operacional-de-Perfis.md:364`: perfil Delivery previsto documentalmente. Na linha 419, recebimento depende de política futura explícita. A solicitação do usuário será traduzida em política e permissões na etapa 3; não altera permissões agora.
- `docs/arquitetura/MHO/MHO-Jornada-Cliente-Catalogo-Digital.md:815`: recebimento assistido gera pendência para conferência do Caixa. Não deve ser confundido com venda finalizada.
- `AGENTS.md`: decisão verificável, contrato, escopo permitido, proteção dos arquivos e validação `guard:all`.

## Arquivos autorizados nesta tarefa

- `.codex/current-task.yaml`: substituir o contrato concluído de commit pelo contrato documental desta etapa, com `DEC-CATALOGO-225`.
- `.codex/worktree-baseline.json`: capturar referência antes das edições documentais, preservando a baseline anterior fora do repositório.
- `docs/arquitetura/decisoes/pizza.yaml`: acrescentar esta decisão, sem reclassificar decisões anteriores.
- Este arquivo de fonte.
- `docs/arquitetura/planos/Plano-Fechamento-Pedido-Unidade-1.md`: registrar checklist e primeiro fluxo proposto para futura revisão da etapa 4.

Os demais 1.183 arquivos existentes constam como protegidos no contrato, incluindo as 482 pendências anteriores. Nenhum arquivo de execução, imagem, schema, configuração comercial, dependência ou guard pode mudar nesta tarefa. Não realizar staging, commit, push, migração, publicação ou chamadas de escrita ao backend.

## Preservação e validação

- Referência anterior: `%TEMP%/alvorada-checkout225-before.json`, com hashes dos 1.185 arquivos existentes, HEAD, branch, lista das 482 pendências e cópias exatas do contrato e baseline anteriores.
- Baseline da nova tarefa capturada após a declaração do contrato e antes de editar registro e documentos.
- Executar `npm run guard:all` e verificar o diff documental, staging vazio e preservação dos arquivos fora do escopo.
- Comparar hashes dos arquivos existentes contra a referência anterior. O conjunto permitido não autoriza usar a captura de baseline para ocultar mudanças de execução.

## Fechamento esperado

Informar a etapa 1 como concluída documentalmente, os vários endereços por cliente incluídos no escopo, a proposta da primeira tela após Fechar pedido e a etapa 2 como próximo checkpoint. Informar `DEC-CATALOGO-225`, validações executadas e limites do que efetivamente foi construído.
