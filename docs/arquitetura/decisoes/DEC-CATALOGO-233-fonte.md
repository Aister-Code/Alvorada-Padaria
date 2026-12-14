# DEC-CATALOGO-233 — Rótulos e obrigatoriedade no fechamento

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Pedido e aprovação

Pedido literal do usuário:

> creio que o enunciado no fechamento de pedido possa ser diferente do menu iniciar, tendo nome e telefone acima dos campos de preenchimwento, o que acha? nesse caso nao precisa estar escrito em segundo plano o nome da pessoa dentro do campo, caso ele nao tenha preenchido no inicio, no menu inicial, jah o formato do telefone eu aho interessante ter o escrito em segundo plano, pois exige o ddd e o cliente pode esquecer. seria interessante ter o asterisco indicando os campos obrigatorios?

Proposta apresentada e aprovada:

1. Enunciado "Seus dados".
2. "Nome *" acima da caixa; quando vazia, sem "Seu nome" dentro.
3. "Celular (DDD) *" acima da caixa; manter "(69) 99999-9999" como exemplo enquanto vazia.
4. Asterisco discreto e legenda "* Campos obrigatórios" uma única vez.
5. Dados já informados continuam preenchidos automaticamente e editáveis.
6. Aplicar também aos obrigatórios do endereço: Endereço, Número ou "Sem número", Bairro/localidade. Complemento e referência seguem opcionais. Apresentação específica do fechamento, preservando o cadastro inicial.

Aprovação literal subsequente:

> implemente

## Escopo aprovado e reaproveitamento

Ampliar `CatalogContactFields` com opção explícita para rótulos visíveis obrigatórios, desativada por padrão. Usar o rótulo canônico `CatalogChoiceLabel`, sem criar tipografia ou aparência local equivalente. Exportar deste componente compartilhado o rótulo reutilizável também pelos campos de endereço. Manter caixas, valores, callbacks, teclado de telefone, autocomplete, nomes de campos, persistência anterior e controles canônicos.

No fechamento, trocar somente o enunciado de contato por "Seus dados", mostrar a legenda uma vez e os rótulos acima das caixas. Preservar dados reais já informados; retirar apenas o exemplo "Seu nome" do campo vazio no fechamento. O exemplo de telefone mantém o DDD, sem fixar o DDD de um valor real. Rótulos dos opcionais podem apresentar "(opcional)"; as caixas e seus exemplos existentes permanecem.

Asteriscos decorativos não substituem indicação acessível de obrigatoriedade. Usar `aria-required` e associar a legenda aos obrigatórios; não adicionar validação ou regra de negócio. Número desabilitado por "Sem número" não exige preenchimento, mantendo a alternativa já aprovada e o valor interno existente. O menu inicial mantém rótulos ocultos, exemplos e comportamento anteriores.

Não alterar rolagem, superfície/dock, Ajuda, seleção, endereço salvo/editável, regras de contato, frete, pagamento, revisão, envio ou backend. A página principal, hook de rolagem e componentes canônicos de escolhas permanecem protegidos. Não habilitar envio nem afirmar persistência operacional.

## Contrato e validações

Contrato `checkout-visible-required-labels-233`, DEC-CATALOGO-233. Referência `%TEMP%/alvorada-checkout233-before.json`, vinculada à prova da DEC-CATALOGO-232, conferida antes das edições. Escopo nos arquivos permitidos; pendências anteriores preservadas, sem staging, commit ou push.

Verificar cadastro inicial inalterado, rótulos e legenda, campos vazios/preenchidos, DDD e validação existente, obrigatórios/opcionais e alternativa Sem número, além de teclado/rolagem. Executar regressões de contato, checkout, contrato, pagamentos e geometria; lint, build, `npm run guard:all` e preview desktop/mobile. Prova em `%TEMP%/alvorada-checkout233-proof.json`; preview e teclado simulados não equivalem à homologação física no Android.
