# DEC-CATALOGO-489 — validação

Decisões usadas: DEC-CATALOGO-489, DEC-CATALOGO-439 e DEC-CATALOGO-345.

## Resultado

SearchFieldAction centraliza o único X dos componentes OperationalOrderSearch e CatalogSearchField. Havendo texto, inclusive espaços, a ação é Limpar pesquisa e usa a ênfase existente; chama somente a limpeza, evita desfoco no pointerdown e retorna o foco ao input com preventScroll. Vazio e com onClose, a ação é Fechar pesquisa, preta no dia e clara na noite. Sem fechamento disponível, vazio não apresenta botão. O X é decorativo para leitores de tela; o botão tem nome e título correspondentes ao estado e respeita disabled.

OperationalOrderSearch conserva type=search, maxLength, busca controlada, Escape e retorno à lupa. A regra CSS local oculta o cancelamento nativo e remove a decoração nativa, mantendo somente o botão do sistema. Os consumidores operacionais de Balcão, Mesas, Atendimento/Cardápio, Delivery, Encomendas, Produção, Conferência e Financeiro/Caixa herdam a regra conforme o campo existente.

CatalogSearchField preserva largura, bordas, destaque, posição e referências de objeto/callback, inclusive cleanup do callback ref. OperationalSaleEntry moveu sua limpeza completa de onClose para onClear: busca, seleção, configuração temporária, quantidade 01 e preço temporário continuam sendo reiniciados. O foco fica sob o controle canônico, sem um segundo focus que possa rolar a tela. OperationalProductPicker e demais pesquisas fixas não recebem fechamento inventado.

No catálogo público, onClear mantém searchExpanded e reutiliza os 700ms existentes de proteção da rolagem. Isso preserva o campo no primeiro toque, mantendo restauração de categorias, fechamento explícito/externo e Escape anteriores. O arquivo público foi incluído no contrato antes de editá-lo, após verificar zero mudanças fora do escopo anterior; scope-extension-proof.json e a linha de base original externa documentam a ampliação.

Buscas próprias de sabores, lista de preços com apenas cancelamento nativo e formulários sem campo recolhível não receberam um novo fluxo. Nenhuma mudança de backend, consulta autorizada, permissões, produtos, preços, pedidos, preparo ou contadores.

## Prova visual e comportamento

Prévia 489 com componentes reais e funções/dados em memória, pelo transporte já existente da prévia 484. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-pesquisa-unica-489.

Mobile 360 × 760, dia e noite: digitar Aister filtra o resultado sem alterar Abertos quatro/Em preparo zero. Um único X e um único botão no campo. Ao limpar, o mesmo input permanece focado e vazio, exibindo Fechar pesquisa. Ao fechar, o input desaparece e o foco retorna a Pesquisar nome ou pedido. search-states.json registra os estados; mobile-dia-limpar.png, mobile-dia-fechar.png, mobile-noite-limpar.png e mobile-noite-fechar.png mostram as superfícies.

O controle operacional conserva 44 × 44px. Limpar usa rgb(104,92,32) no dia e rgb(184,201,164) na noite; fechar usa rgb(0,0,0) no dia e rgb(238,242,237) na noite. A folha CSS efetivamente carregada contém a regra ::-webkit-search-cancel-button com display:none e as capturas mostram um único X. A leitura de getComputedStyle desse pseudo retornou flex e não foi usada como prova do cancelamento nativo; o registro bruto foi preservado. Não houve teste físico do teclado de um celular.

## Validações

131 testes aprovados em sete suítes dos fluxos afetados: pesquisa operacional, busca canônica de produtos, entrada do PDV, seletor de produtos, página presencial, Delivery e Encomendas. Incluem dois toques, espaços, foco/retorno à lupa, consultas fixas, referência/cleanup, disabled e descarte da seleção pendente. O contrato público atualizado obteve 64 aprovações e conserva cinco falhas preexistentes sobre componentes de fechar/voltar/rodapé, byte a byte iguais à linha de base. preexisting-contract-failures.json verifica os mesmos casos já registrados na tarefa 487. Não houve aumento de timeouts nem alteração dessas expectativas antigas.

O contrato público e as verificações estáticas foram executados novamente após o callback público. TypeScript completo, ESLint, Prettier e npm run guard:all aprovados. final-checks.json e guard-all.log registram os resultados, incluindo decisões/fontes, linha de base, escopo, protegidos preservados, staging vazio, fonte do catálogo e primitivos canônicos. Sem somar execuções repetidas: 195 aprovações e cinco falhas preexistentes em 200 casos únicos.

## Rede local e encerramento

https://padaria.local:5173/?v=489 entrega a versão atual por HTTPS validado na interface 192.168.1.165. mobile-health.json registra HTTP 200 e o conteúdo novo, inclusive controle, consumidor operacional e callback público. O mesmo atalho base permanece; reabrir carrega a atualização.

Contrato e linha de base capturados antes das alterações funcionais; originais em pre-task.json, baseline.json e before/. Sem dados reais alterados, ambiente, staging, commit ou push.
