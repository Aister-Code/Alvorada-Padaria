# DEC-CATALOGO-439 — Validação

Data: 22/10/2026. Decisões utilizadas: **DEC-CATALOGO-439**, **DEC-CATALOGO-438**, **DEC-CATALOGO-435**, **DEC-CATALOGO-432** e **DEC-CATALOGO-429**. Fonte humana e aprovação final em `DEC-CATALOGO-439-fonte.md`; cópia verificável da prévia em `439-proposta-aprovada.html`. Contrato: `cabecalho-atalhos-correcoes-439`.

## Resultado

- Mesas/Balcão usam o cabeçalho canônico integrado: Voltar e título de 22 px; Cardápio autorizado, conversas da etapa, lupa e um único menu ☰. Etapa factual e **A corrigir · quantidade ⌄** ficam na parte inferior do mesmo cabeçalho. Não há a barra de ferramentas separada, o resumo repetido no conteúdo nem o menu ⋮ contextual duplicado da página.
- Etapa e A corrigir compartilham a mesma classe canônica: 13 px na escala normal, peso 500 e controles com altura mínima de 44 px. Correções usam âmbar claro, sem caixa preenchida. Os ícones continuam com nomes acessíveis e as mensagens conservam o sinal factual de novidade.
- A lupa revela o campo canônico com contorno suave e foco para escrever. X, Escape ou a própria lupa fecham a pesquisa, limpam o filtro e devolvem o foco ao atalho. A seleção e paginação continuam sendo tratadas pela consulta existente.
- O ☰ reúne Nesta tela (Lista, Grade e Novo atendimento no PDV) e Geral (Histórico e central, Saúde e Ajuda). Reutiliza navegação, permissões e controles existentes. A composição contextual usa superfície única, com grafite à noite; os consumidores antigos do menu e do cabeçalho mantêm seus padrões por padrão.
- O resumo de correções reaproveita o snapshot autorizado e conta pedidos distintos do setor factual. Abre a lista canônica com motivos, Acompanhamento e Histórico existentes. A abertura não registra ciência nem resolve tarefas. Autorizações urgentes permanecem no aviso global existente.

## Verificações executadas

1. **158 testes distintos aprovados em oito suítes**, nas execuções pertinentes: Presencial (34), avisos administrativos (52), seletor de filas (35), menu geral (15), cabeçalho (15), navegação do setor (1), pesquisa (1) e conversas (5). Incluem Mesas/Balcão, abertura e fechamento da busca, foco, filtros no servidor, menu único, ordem dos atalhos, PDV e central existentes, contagem e isolamento de correções por setor, ausência de gravações pela apresentação e preservação de autorizações globais.
2. A primeira execução concorrente teve dois timeouts de 5 s e duas falhas de inicialização de workers. As quatro suítes afetadas foram executadas em uma única thread, com limite de 15 s. Um teste antigo ainda procurava a busca permanentemente aberta; foi atualizado para acionar a lupa. A suíte Presencial final passou com os 34 testes. As três outras suítes passaram na execução serial. Nenhum teste foi excluído ou enfraquecido para contornar uma falha funcional.
3. **TypeScript (`tsc -b`), ESLint, Prettier e build de produção do Vite aprovados**. O build conserva os avisos anteriores de comentários de dependência e tamanho do bundle, sem erros de compilação. Logs finais em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa439`.
4. **Componentes reais no navegador**, em preview isolado com dados ilustrativos e gravações bloqueadas. Confirmados menu único com Lista/Grade/PDV e itens gerais, abertura da busca, Escape com retorno do foco à lupa e abertura da lista A corrigir com dois pedidos de Mesas. O aviso ilustrativo de Delivery fica fora dessa lista. Evidência visual em `qa439/mobile-dia-noite.png`.
5. **Seis verificações responsivas**, dia e noite: frames de 390 px em leitura normal, 320 px em leitura grande e 360 px em leitura normal. Nenhum overflow horizontal interno. Todos os alvos do cabeçalho têm pelo menos 44 px de altura. Etapa e correções medem 13 px/peso 500 na escala normal e 14,04 px/peso 500 na ampliada. Título de 22 px/23,76 px, respectivamente. Na largura mais estreita, o título reorganiza a linha sem corte ou sobreposição. Medições completas em `qa439/mobile-metrics.json`.
6. **Atendimentos reais preservados por consulta somente leitura**: #000007/Mesa 12 e #000008/Mesa 13 mantêm os mesmos hashes dos pedidos e dos dois itens registrados na DEC437, com total R$ 33,00 e Coca-Cola 600 ml. A troca continua disponível para execução humana. Evidência em `qa439/test-orders-preserved.json`.
7. **`npm run guard:all` aprovado**: baseline, contrato, decisões ativas e com fontes, copy, arquivos permitidos/protegidos, staging vazio, fonte do catálogo e primitivos canônicos. A comparação final com a linha de base anterior da tarefa é registrada em `qa439/scope-proof.json`, preservando alterações anteriores, branch e HEAD. Sem staging, commit ou push.

## Preview e retomada

- ERP real atualizado no servidor existente: `https://padaria.local:5173/`. Recarregar a página do celular e abrir Mesas → Servidos para conferir o cabeçalho e depois retomar o pedido #000007.
- Comparação isolada com componentes reais: `https://padaria.local:5173/.codex/qa/439-mobile.html`. As preferências de leitura do preview pertencem somente ao operador fictício QA439. Os dados ilustrativos não executam a troca dos atendimentos reais.
