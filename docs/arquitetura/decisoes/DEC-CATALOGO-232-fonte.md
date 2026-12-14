# DEC-CATALOGO-232 — Sem número dentro da caixa do número

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Pedido, proposta e aprovação

Pedido literal do usuário:

> teria como inserir o seletor de sem numero no campo do numero? ficaria mais intuitivo e harmonioso, o q vc acha?

Proposta apresentada: colocar "Sem número" à direita, dentro da mesma caixa do número, reutilizando o seletor quadrado aprovado; ao marcar, desabilitar o número; ao desmarcar, permitir preenchimento novamente. Retirar a opção debaixo da referência e aproximá-la do campo correspondente.

Aprovação literal subsequente:

> otimo, implemente

## Implementação e preservação

Reutilizar `CatalogChoiceMarker`, `CatalogChoiceLabel`, alvo de toque do `catalogChoiceRowClassName` e a aparência da caixa compartilhada `catalogContactFieldClassName`. Número à esquerda e seletor à direita no mesmo contorno, sem controle separado abaixo da referência. Não inserir marcador dentro do elemento HTML input nem botão dentro de label; preservar rótulo acessível Número e estado acessível da seleção.

Manter o valor interno existente "Sem número" e seu comportamento de gravação no rascunho. Quando assinalado, o espaço numérico fica vazio/desabilitado, evitando repetir "Sem número" nos dois lados da caixa. Ao desmarcar, o número fica vazio e editável, como antes; não restaurar valor descartado nem alterar validações, campos obrigatórios ou dados do endereço.

Preservar teclado Next/Done, avanço entre inputs, "Salvar" no dock e rolagem da DEC-CATALOGO-231. Ao procurar o próximo controle a revelar, ignorar o seletor que está na mesma linha do input; continuar revelando o próximo controle abaixo na vertical. Não criar regra nova de endereço, pagamento, frete ou envio nem modificar o design dos demais campos e componentes canônicos.

## Escopo e validações

Contrato `checkout-number-inline-selector-232`, DEC-CATALOGO-232. Linha de base `%TEMP%/alvorada-checkout232-before.json`, vinculada à prova da DEC-CATALOGO-231, verificada antes das edições. Arquivos permitidos no contrato; página principal, controles canônicos, pagamento/totais, backend, configurações, dados e fontes anteriores protegidos. Sem staging, commit ou push.

Validar associação/posição da opção, marcar/desmarcar, valor salvo "Sem número", avanço/rolagem preservados e preview mobile estreito. Executar regressões pertinentes, lint, build e `npm run guard:all`; registrar preservação em `%TEMP%/alvorada-checkout232-proof.json`. Testes de teclado simulado não equivalem a homologação física no Android.
