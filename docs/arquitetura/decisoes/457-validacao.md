# DEC-CATALOGO-457 — quantidade legível sem multiplicador

## Decisões e escopo

- DEC-CATALOGO-457: escolha explícita de `01 un.` para linhas, `01 item / 02 itens` para resumos e preservação de pesos.
- DEC-CATALOGO-454, 455 e 456: preservar controles de quantidade, nomes e busca de pizzas, inclusão direta e retorno do foco.
- Fonte: `DEC-CATALOGO-457-fonte.md` e `457-estado-atual.jpg`.
- Contrato: `.codex/current-task.yaml`, tarefa `quantidade-exibida-dois-digitos-un-457`.

## Implementação

O formatador canônico `catalogQuantityPresentation.ts` oferece `formatItemQuantity` e `formatItemCount`, reutilizando a regra dos controles. Inteiros de 1 a 9 recebem zero inicial; 10 ou mais conservam todos os dígitos. Zero não é preenchido. Pesos conhecidos conservam três casas decimais e kg. Projeções legadas fracionárias sem unidade conservam o numeral, sem inferir uma unidade.

Aplicado às leituras equivalentes de catálogo/sacola, PDV/cupom/revisão, mesas/contas, cartões, detalhes, conferência, correção/troca, cancelamento e produção. Adicionais gerados de dados numéricos recebem a mesma apresentação. Textos livres e históricos já armazenados não são reescritos. Contadores de avisos, pedidos, agenda, mesas, códigos, datas, preços e parcelas permanecem fora desta regra.

Nenhuma alteração de banco, cálculos, estoque ou histórico. Impressão e mensagens geradas pelo backend não foram alteradas. O arquivo de imagens do catálogo e os fluxos de confirmação permanecem preservados.

## Preview e inspeção visual

- `.codex/qa/457-mobile.html?frame=day` e `?frame=night`: telas reais com adaptador local em memória e gravações externas bloqueadas.
- Verificado em viewport móvel de 320 px: busca por Moda Alvorada, escolha de tamanho, inclusão direta com busca vazia e focada, revisão com `01 un. · R$ 60,00`, total R$ 60,00 e as ações Editar/Confirmar pedido preservadas, dia e noite.
- O adaptador anterior possuía um snapshot incompleto que não abria a revisão de pizza; somente o novo adaptador 457 foi completado para a demonstração.
- Evidências locais: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa457-implementation/revisao-01-un-dia.png` e `revisao-01-un-noite.png`.

## Validações

Resultados automatizados e auditoria final registrados junto às evidências em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa457-implementation/`.

Os testes novos cobrem 01, 09, 10, 15, 100, zero, singular/plural, pesos de 0,250 e 1,000 kg, edição sem mudança do valor e a revisão real em ambos os temas, preservando dados e callbacks. As expectativas dos testes existentes foram ajustadas apenas onde a apresentação numérica mudou; exemplos históricos em texto livre permanecem literais.

- TypeScript: `tsc -b` aprovado, sem diagnósticos (`typecheck-final.txt`).
- ESLint dos arquivos de aplicação, testes e preview do contrato: zero erros; um aviso anterior em `OrderCancellations.tsx:110` sobre cleanup de ref (`lint.txt`), trecho não alterado.
- `npm run guard:all`: aprovado, incluindo baseline, decisões, copy, escopo, arquivos protegidos, staging vazio, fonte do catálogo e primitivos canônicos (`guards.txt`).
- Bateria ampliada: 518 testes executados. A primeira execução expôs expectativas antigas de quantidade, duas instabilidades de tempo e falhas anteriores de fixtures.
- Rechecagem dos três arquivos de alterações, acompanhamento e entrega: 204 testes aprovados (`test-recheck.txt`).
- Comparação anterior sem sobrescrever a aplicação: plugin local de teste carrega as cópias anteriores dos arquivos e testes. Reproduziu 20 falhas preexistentes: 12 em `ProductionBoard.test.tsx` (fixture de correções sem `page` e seletor antigo) e oito em `venda/cart.test.tsx` (esperam Adicionar depois de Incluir, substituído pela DEC-CATALOGO-456). O teste integrado de preparo passou nessa comparação (`test-baseline.txt`).
- Rechecagem final dos três arquivos comparados e dos dois testes novos: 36 aprovados e as mesmas 20 falhas anteriores, sem falhas novas (`test-final-current.txt`). Considerando as rechecagens dos 24 arquivos exercitados, 498 testes distintos aprovados e 20 falhas reproduzidas na linha de base. A suíte completa, portanto, não está verde; as falhas anteriores não foram ocultadas nem corrigidas fora do escopo.
- Capturas do navegador confirmam o novo texto nos dois temas; nenhum pedido real foi confirmado.

Sem staging, commit ou push.
