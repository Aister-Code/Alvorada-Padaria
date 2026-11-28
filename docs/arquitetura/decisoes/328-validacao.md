# Validação DEC-CATALOGO-328

Data: 2026-10-10. Decisões usadas: DEC-CATALOGO-328, DEC-CATALOGO-327 e DEC-CATALOGO-193.

## Escopo executado

1. Ajuda integrada à barra verde da sacola centralizada verticalmente, sem duplicidade.
3. Quantidade, ação e Ajuda com alturas compatíveis. Incluir acima do valor nas fichas e pizzas. Espaçamentos menores em até 340 px preservam fonte G e alvos de quantidade de 44 px.
4. Alinhamento compartilhado preservado em edição, sacola, Seus dados e controles das demais etapas de compra, sem mudar copy ou funções.
5. Rodapé operacional ancorado à janela. Reserva de espaço considera altura da navegação e deslocamento positivo da página por aviso da Central. Base permanece imóvel; acessos adicionais expandem acima em três colunas, ou duas em largura estreita/fonte G, sem rolagem lateral. Permissões e destinos preservados.
6. Conferência dia/noite e P/M/G com validações abaixo.

Item 2 permanece pendente. ProductCard, PizzaFlavorCatalogCard e PizzaTwoFlavorsEntryCard comparados com a linha de base: conteúdo e geometria idênticos. Demonstração fora do repositório: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/card-fonte-g-reticencias.html`. Somente a proposta apresenta descrição abreviada e mais espaço interno para preço.

## Conferência visual e funcional

Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa328`.

- `catalogo-pmg-dia-noite.json`: seis combinações em 320 px; Ajuda única e desvio vertical zero; quantidade, ação e Ajuda com mesma altura. Valor inteiro em uma linha, sem reduzir a fonte: P 18 px, M 20 px, G 23 px.
- Produto em 390 px/fonte G; pizza em 320 px/fonte G; sacola, edição e Seus dados em 320 px/dia e noite. Screenshots correspondentes preservados. Nenhum pedido enviado ou dado pessoal preenchido.
- `gerente-pmg-dia-noite.json`: seis combinações em 320 px, posição da base idêntica antes/depois de expandir, margem inferior 4 px, grade acima, nenhum nome ou acesso com overflow horizontal.
- `gerente-390-noite-m.png`: três colunas, sem overflow horizontal.
- Uma aba temporária nova do ERP apresentou timeout de 1 s na consulta preexistente `administration/central:summary` durante o trabalho. A conferência do gerente usou a aba já autenticada. Nenhum código do backend foi alterado nesta tarefa.
- Demonstração do card: foto original incorporada, altura G de 123 px, mesma geometria externa do card existente, reticências funcionais e descrição completa por toque. Conferida em 320/390 px. JavaScript validado; fragmento menor que 1 MB.
- Sacolas locais de teste removidas; abas temporárias fechadas; preferências e viewport temporário restaurados.

## Verificações automáticas

- 157 testes distintos aprovados: CatalogActionBar (7), catalogHelp (23), page.contract (69), PizzaBuilder.contract (53), OperationalDock (5).
- A inicialização de um worker em forks excedeu o tempo disponível; reexecução em threads aprovou. Dois testes de Ajuda excederam 5 s numa execução posterior; reexecução com limite de 20 s aprovou os 23, sem alterar assertions ou arquivos de configuração.
- ESLint dos arquivos de implementação e teste alterados: aprovado.
- TypeScript e build final: aprovados. Apenas avisos do bundler sobre tamanho de chunks e comentários de dependência.
- `npm run guard:all`: aprovado, incluindo linha de base, decisões, escopo, proteção, staging vazio, fonte do catálogo e primitivos.

Sem staging, commit, push, publicação ou alteração de arquivos protegidos. Alterações anteriores preservadas pela linha de base.
