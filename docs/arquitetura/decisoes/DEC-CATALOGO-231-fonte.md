# DEC-CATALOGO-231 — Rolagem durante o preenchimento do fechamento

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Pedido literal e evidência

O usuário enviou o screenshot do endereço em edição com teclado aberto e solicitou:

> ajuste a rolagem, pois ao inserir dados a tela deve ir mostrando as demais partes abaixo, correto?

Evidência local: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-bba057a0-6e22-488c-8462-19ca12364ac9.jpg`, SHA-256 `a33302904fe3267e7ac2aeedf3a813b7be857b33e00081986d7bbb68e4ab8d06`. O campo bairro está focado; complemento aparece cortado pelo limite do corpo, referência fica abaixo e o botão Salvar permanece no dock acima do teclado. A identificação pessoal do print não deve virar dado de teste, cadastro ou preenchimento automático.

## Correção autorizada

`VisualBagSheet` já adapta altura/posição ao visualViewport e mantém cabeçalho/dock fora do corpo rolável. Falta acompanhar foco, digitação e mudança de área visível com rolagem interna. Reutilizar essa estrutura sem mover o botão Salvar nem alterar dimensões, cores, tipografia, copy, campos ou validações.

Manter o campo ativo inteiro visível acima do dock, revelando o próximo campo/controle quando ambos couberem. Recalcular após foco, digitação, abertura/fechamento e ajuste do teclado. Rolar somente o corpo do fechamento, sem deslocar o catálogo ao fundo. Se tudo já estiver visível, não rolar. Se a área for muito pequena, priorizar o campo em edição. Não roubar foco nem avançar automaticamente ao digitar um número ou palavra.

O avanço pelo teclado entre os campos de endereço segue a ordem existente: endereço, número, bairro/localidade, complemento, referência. Pular número desabilitado por "Sem número". A tecla Próximo/Enter em campo intermediário foca o seguinte sem submeter prematuramente o endereço; Tab continua nativo. Preservar composição de texto e a ação existente no último campo. Não saltar complementos/referências opcionais nem criar novos CTAs. Usar hints de teclado Next/Done apenas nos campos de endereço.

O mesmo acompanhamento do corpo atende contato e valor para troco, sem mudar seus componentes canônicos ou regras. Ajuda/diálogo de exclusão aberto suspendem o acompanhamento do fechamento. Mudanças de passo preservam o comportamento anterior de iniciar pelo título/topo. Manter o rascunho, sacola, formas presenciais, revisão, frete ainda sem cotação definitiva e envio desabilitado da DEC-CATALOGO-230.

## Escopo e validações

Contrato `checkout-field-scroll-231`, DEC-CATALOGO-231. Linha de base externa `%TEMP%/alvorada-checkout231-before.json`, vinculada à prova anterior `%TEMP%/alvorada-checkout230-proof.json`, verificada antes das edições. Alterar somente arquivos permitidos; componentes canônicos, fontes anteriores, pagamentos/totais, backend, dados, configurações, dependências e guards protegidos.

Testar visibilidade do campo/próximo controle em área reduzida, atualização com visualViewport, ausência de rolagem desnecessária, manutenção do foco, teclado Next/Enter e "Sem número". Reexecutar regressões pertinentes de checkout/contato/contrato, lint, build e `npm run guard:all`. Verificar preview e hashes protegidos. Não alegar teste de teclado físico Android se apenas simulado. Não realizar staging, commit ou push.
