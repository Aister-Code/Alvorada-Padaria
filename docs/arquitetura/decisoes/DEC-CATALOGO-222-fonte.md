# DEC-CATALOGO-222 — Correção manual do lint por blocos

Status: approved_later. Fonte: conversa local de 2026-10-04.

Após a limpeza técnica DEC-CATALOGO-221, o usuário recebeu o relatório de 42 erros e 10 avisos anteriores. A proposta foi: "Posso iniciar uma rodada separada de correção manual do lint, por blocos, começando pelos símbolos sem uso?". A resposta foi: "pode realizar sim". Permanecem as instruções do usuário para comunicar cada bloco e preservar funcionamento, visual e configurações aprovadas.

## Escopo aprovado

- Revisar manualmente os 52 diagnósticos listados no relatório COMMIT-CATALOGO-221.md; não aplicar autofix global nem desligar regras do ESLint. Registrar e validar cada bloco.
- Remover imports, tipos, valores derivados puros e funções internas sem referências de execução. Preservar chamadas com efeitos, assinaturas públicas, propriedades usadas pelos chamadores e ordem/quantidade dos Hooks existentes de estado e efeito. Quando somente a leitura de um estado estiver sem uso, omitir a variável no destructuring e manter o Hook/setter. A estabilização aprovada pode acrescentar useCallback/useMemo incondicionais antes dos consumidores, sem mover os Hooks existentes de estado ou efeito.
- Remover JSX permanentemente desativado por false e funções antigas não montadas, sem remover ou alterar a interface ativa. Se um contrato literal descreve um helper que não é mais chamado, atualizar a verificação para o componente canônico efetivamente usado, conservando a cobertura e referenciando os trechos locais antes/depois.
- Trocar espaços literais de regex por quantificadores equivalentes nos três padrões do parser de guard, sem modificar padrões aceitos ou validações operacionais.
- Separar utilitários e constantes de módulos React somente quando necessário à regra Fast Refresh. Preservar valores, classes e implementação das variantes canônicas; atualizar todos os imports locais. Não criar variantes visuais, mudar o design system ou usar exceção de lint para esconder o problema.
- Conferir os dez avisos de dependência de Hooks. Estabilizar callbacks/valores derivados com dependências explícitas preservando as condições e operações existentes. Não introduzir novos eventos de negócio, chamadas ao backend ou alterações em autenticação/configuração.
- O escopo novo inclui os arquivos antes fora do contrato, apresentados no relatório aprovado, inclusive limpeza estática e dependências de Hooks em src/pages/whatsapp/page.tsx. Não enviar mensagens, pedidos, pagamentos, login ou gravação de dados reais durante a verificação.
- Preservar imagens, preços, schema, dados comerciais, manifests, lockfiles, dependências, configurações de execução e fontes protegidas de design/branding. A liberação para registrar arquivos protegidos e uma instalação limpa continuam tarefas separadas.
- Validar lint, testes adequados, build, diff, guard:all e prévias dos fluxos afetados. Usar a referência de %TEMP%/alvorada-lint222-state.json e seus arquivos copiados para comprovar ausência de mudanças fora do escopo.
- Sem staging, commit, push ou mudança de branch.

## Evidências

- COMMIT-CATALOGO-221.md e %TEMP%/alvorada-cleanup221-lint.json: arquivos/linhas e 35 símbolos sem uso, três regex, três módulos Fast Refresh, uma expressão constante e dez dependências de Hooks.
- Busca local de referências em src/ e convex/ diferencia funções chamadas, funções exportadas e helpers antigos somente descritos por contratos de código-fonte.
- PizzaBuilder.tsx: transitionMessage não é lido, mas seu useState/setter participam de confirmHalf1; preservar o Hook. getPizzaFlavorPrice e getPizzaRemovalCountLabel são cálculos puros já implementados em pizzaBuilderUtils.ts.
- TodayAgendaCard.tsx: bloco false && (...) não renderiza; cancelAlert não tem chamador.
- RoleSelect.tsx, button.tsx e button-group.tsx: utilitários exportados junto com componentes são a origem dos três diagnósticos Fast Refresh; a mudança é de localização/import, sem mudança de valores.
- WidgetConfigPanel.tsx, PizzaBuilder.tsx, catalog/page.tsx, login/page.tsx e whatsapp/page.tsx: os callbacks e condições de demonstração/consulta já existentes são a referência única de funcionamento.

## Ajuste do contrato na validação

A primeira suíte completa passou 386 testes e encontrou uma segunda contagem literal de SelectionSquare em pizzaBuilderUtils.test.ts:727. O total anterior de 13 incluía o marcador no helper PizzaDoubleRemovalSection, sem chamador; após sua remoção existem 12 usos, preservados nos componentes ativos. Assim como PizzaBuilder.contract.test.ts:87, essa verificação deve contar 12 e manter as demais asserções do primitivo. O teste foi acrescentado ao allowed_files dentro da correção aprovada de contratos que descrevem helpers antigos.

Antes da ampliação, guard:all passou e a prova integral registrou zero arquivos inesperados/protegidos alterados. A referência original do guard e o contrato original foram copiados para %TEMP%/alvorada-lint222-baseline-initial.json e %TEMP%/alvorada-lint222-contract-initial.yaml. Uma nova captura antecede somente esse ajuste de teste. Os hashes de %TEMP%/alvorada-lint222-state.json continuam sendo usados para avaliar toda a tarefa desde o início; a nova captura não substitui essa comparação integral.
