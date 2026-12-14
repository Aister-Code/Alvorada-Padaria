# DEC-CATALOGO-226 — Contratos e estados do fechamento, etapa 2

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Autorização recebida

No fechamento da etapa 1, o assistente informou: "Próximo checkpoint — base dos registros. Organizar pedido, endereço escolhido, pagamento, recebimento e prestação de contas." O usuário respondeu:

> excelente, vamos ao proximo passo

A resposta autoriza preparar a etapa 2 do checklist: contratos, estados, vínculos, auditoria, valores e contexto de unidade especificados e revisáveis. O contrato dessa tarefa mantém o escopo documental. Vocabulário e regras propostos neste documento não passam a ser funcionalidades implementadas nem decisões de negócio aprovadas por antecipação.

Durante a análise foi solicitado:

> Para vincular o catálogo à unidade correta: a unidade 1 corresponde à Matriz e a unidade 2 à Filial? Encontrei identificações diferentes entre os módulos e quero preservar os dados existentes.

O usuário confirmou:

> Sim, unidade 1 é Matriz e unidade 2 é Filial

A resposta confirma a identidade operacional das unidades. Não autoriza renomear ou migrar registros antigos, presumir chaves existentes no banco nem liberar o catálogo da Filial.

## Fonte do escopo existente

`DEC-CATALOGO-225-fonte.md` preserva as instruções já confirmadas: catálogo online inicial da unidade 1, aprovação pelo atendente antes do preparo, entrega/retirada, pagamento presencial por crédito/débito/Pix/dinheiro, recebimento pelo entregador com prestação de contas, registro de problemas, vários endereços por cliente e revisão de cada etapa.

`Plano-Fechamento-Pedido-Unidade-1.md`, etapa 2, define o critério desta tarefa: "Contratos, estados, vínculos, auditoria, valores e contexto de unidade especificados e revisáveis."

## Evidências locais da análise

- `convex/schema.ts:23`: endereço estruturado sem identificador, apelido ou padrão.
- `convex/schema.ts:325`, `349`, `369`, `388`, `402`, `422`: pedido, endereço do pedido, itens, eventos, venda e cliente. O cliente admite vários endereços; eventos exigem operador e pedido. Não há eixo próprio de recebimento/prestação de contas nessas tabelas.
- `convex/schema.ts:507`, `562`: sessões e snapshots de conversão existentes, com vocabulário próprio a preservar.
- `convex/catalog/contracts.ts:126`: configuração da pizza com sabores e tamanho, sem retiradas explícitas por metade nesse objeto.
- `src/pages/catalog/_components/ProductSheet.tsx`: `PizzaCartSelection` inclui retiradas por metade e `cartReview` organiza adicionais/retiradas. A conversão precisa preservar a composição efetivamente selecionada, sem presumir que o contrato atual já cobre todo o modelo visual.
- `convex/ojc/catalogo.ts:249`: converter sessão vincula um pedido existente, não cria um pedido nem realiza pagamento.
- `convex/venda/pedidos.ts:618`, `816`: criar pedido exige operador; confirmação atual envia para produção. Cliente público não pode ser representado por operador fictício.
- `convex/venda/delivery.ts:85`, `110`: saída e entrega atuais geram eventos operacionais.
- `convex/caixa/vendas.ts:25`: fechamento exige entregue e depois modifica o status para pago. Um eixo único mistura andamento operacional e financeiro.
- `convex/auth/operators.ts`: chaves locais `matriz` e `filial-1` na configuração inicial de operadores.
- `src/pages/dashboard/usuarios/page.tsx:18`: fallback `matriz`; `src/pages/caixa/page.tsx:42`, `src/pages/venda/page.tsx:87` e `FilaEntregaTab.tsx:63`: fallback `alvorada-01`. A equivalência de registros reais precisa ser verificada antes de qualquer migração.
- `src/pages/catalog/_components/visitorContact.ts`: nome/telefone salvos no navegador, sem comprovação de identidade.
- `docs/arquitetura/MHO/MHO-Jornada-Cliente-Catalogo-Digital.md:76`, `798`, `815`, `842`: multiunidade, edição/complemento, recebimento assistido e status simplificado para o cliente.
- `AGENTS.md`: "Propostas novas podem ser documentadas, mas nao implementadas sem decisao aprovada."

## Entrega desta etapa

- Preparar `Fechamento-Etapa-2-Contratos-e-Estados.md`, com separação dos domínios, registros mínimos, vocabulário proposto, transições, valores, troco, rastreabilidade, falhas, compatibilidade e exemplos concretos.
- Atualizar somente o acompanhamento da etapa 2 e a confirmação Matriz/Filial no checklist existente.
- Acrescentar esta decisão ao registro e declarar o novo contrato antes das edições documentais.
- Preservar toda a execução e os dados; não implementar endpoints, enums, schema, componentes, controles de acesso ou integração real nesta tarefa.
- Não iniciar a etapa 3 antes da revisão desta entrega. Autorização para documentar não significa aprovação antecipada de todas as regras propostas.

## Referência anterior e preservação

Antes de editar, validar a prova da etapa 1 e guardar `%TEMP%/alvorada-checkout226-before.json`, contendo hashes dos 1.187 arquivos existentes, cópias exatas de contrato/baseline, HEAD, branch e diff anterior. Havia 484 arquivos não rastreados: 482 pendências originais e dois documentos da etapa 1. A fonte da DEC-CATALOGO-225 é protegida e permanece idêntica.

Arquivos permitidos: contrato atual, baseline ignorada, registro de decisões, este arquivo, checklist de acompanhamento e especificação da etapa 2. Os outros 1.184 arquivos existentes ficam protegidos. Capturar a baseline após declarar o contrato e antes das edições documentais; não recapturar depois para ocultar mudanças.

## Validação e fechamento

- Executar `npm run guard:all`, revisar o diff e conferir os novos documentos.
- Comparar os hashes integrais fora do escopo com a referência anterior; conferir que as pendências anteriores continuam no disco e fora do staging.
- Preservar HEAD/branch e staging vazio; não fazer commit, push, publicação ou chamadas de escrita ao backend.
- Informar a etapa 2 como especificação preparada para revisão, sem alegar implementação operacional ou tela nova.
- Informar DEC-CATALOGO-226, resultados e próximo checkpoint 3. Preservar a prova em `%TEMP%/alvorada-checkout226-proof.json`.
