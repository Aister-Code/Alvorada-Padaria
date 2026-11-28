# Validacao — DEC-CATALOGO-345

Data: 13/10/2026. Contrato: adicionar-produto-canonico-345.

## Resultado implementado

1. OperationalProductPicker usa Todos e tres categorias da ordem factual existente, sem comprimir rotulos. As demais usam CategoryExpander e CategoryTab canonicos, com identificador independente por instancia, selecao preservada e grupos com quebra de linha quando necessario.
2. CatalogSearchField extrai a busca publica existente sem alterar seus defaults, eventos, ref, foco, fechamento ou contexto. O seletor interno reutiliza lupa, bordas e campo com a largura disponivel, preservando termo e initialSelection.
3. PizzaTwoFlavorsEntryCard publico existente foi exportado e integrado na grade operacional. Props operacionais restringem preco inicial a sabores vendaveis com M/G confirmado, sem preco base de outro tamanho nem fallback DEV. Bloqueios disabled/ocupado e onNeedsOrder permanecem. Defaults publicos permanecem inalterados.
4. ProductCard comum e os consumidores fontes nao foram redesenhados. ProductSheet, PizzaBuilder, Ajuda integrada ao rodape, configuracoes, escolha de preco, gravacao final, autorizacoes e alteracoes posteriores permanecem nos componentes/regras existentes.

Elegiveis: dois usos em OrderChanges, PDV e Adicionar consumo em Mesas. Estilos dia/noite e leitura P/M/G. Nenhuma mudanca de backend, dados, usuarios, PINs, pagamentos, permissoes, env/config ou gerados. Sem commit, staging, push ou publicacao HTTPS.

Decisoes utilizadas: DEC-CATALOGO-345; preservadas DEC-CATALOGO-344, DEC-CATALOGO-343, DEC-CATALOGO-341 e DEC-CATALOGO-259.

## Validacoes executadas

- Seletor/busca: 20 casos aprovados; mais um caso publico do mesmo arquivo, executado isoladamente apos sua inclusao, aprovado. Total distinto relacionado: 21. Cobre categorias adicionais, termos independentes, dia/noite/P/M/G, navegacao sem gravacao, configuracao completa, falha/repeticao, preco pendente/P-only, preco M/G vendavel, bloqueios e default publico.
- Consumidores: 59 casos aprovados (OrderChanges 35; TablesPanel 17; Venda priceSelection 7). Novos casos verificam pizza completa no rascunho com confirmacao final/autorizacao, inclusao somente na comanda/rodada existente e opcao/preco encaminhados apos busca/categoria adicional.
- Suite publica ampla: 97 casos; 66 aprovados e 31 falhas de contratos/fixtures anteriores descritas abaixo. Nao foi considerada uma suite integralmente aprovada.
- Total distinto observado nos lotes: 177; 146 aprovados, 31 falhas anteriores. Os 80 casos do seletor/busca/default publico/consumidores passaram.
- TypeScript: tsc -b, codigo de saida 0 na verificacao final.
- Build Vite: codigo de saida 0; aviso de chunk JavaScript grande permanece, sem alterar bundling nesta tarefa.
- ESLint dos nove arquivos de codigo/testes alterados: codigo de saida 0; zero erros e zero avisos.
- Prettier dos mesmos arquivos: codigo de saida 0.
- Verificacao obrigatoria: npm run guard:all. Resultado final arquivado em qa345/run-status.json e qa345/guard.log.

Os primeiros testes novos continham uma contagem incorreta de categorias inativas (Todos ja ativo); o teste foi corrigido para tres inativas. O teste novo de default publico recebeu o tipo factual Id de seu identificador simulado. O import Input que deixou de ser usado pela extracao foi removido. Nenhuma dessas correcões alterou regras de negocio.

## Pendencias de testes anteriores, fora dos quatro ajustes

1. catalogHelp.test.tsx: 23 casos; catalogOpening.test.tsx: 5 casos. Renderizam o catalogo com ThemeProvider sem o NativeChatProvider exigido desde DEC338. Falham em native_chat_provider_required antes de renderizar a busca. O aplicativo real ja envolve o catalogo no NativeChatProvider em src/App.tsx:352. Estes testes nao foram alterados nesta tarefa.
2. page.contract.test.tsx: 3 asserts antigos. Procuram largura w-[92px] da Ajuda diretamente no page.tsx, embora esteja em CatalogFooterHelp; exigem URL wa.me substituida pelo chat ERP aprovado; e esperam texto de edicao diretamente no ternario em ProductSheet, embora a apresentacao responsiva use editActionLabel. Os trechos referentes a busca extraida foram atualizados sem retirar os demais contratos.

Auditoria independente e hashes SHA256 comprovam que App.tsx, NativeChatProvider.tsx, CatalogFooterHelp.tsx, ProductSheet.tsx, catalogHelp.test.tsx e catalogOpening.test.tsx permanecem identicos a linha de base345. A manutencao dessas fixtures/asserts anteriores permanece pendente; nao se reintroduziu WhatsApp externo ou variantes antigas para satisfaze-los.

## Preview e limites

Preview local e os dois modulos atualizados responderam HTTP200. Nao foi necessario reiniciar, ativar backend ou modificar banco/armazenamento.

A verificacao visual real no navegador/dispositivo nao foi concluida: o acesso de automacao ao preview continua bloqueado pela politica de URL do navegador. Nao foi contornado esse bloqueio. Os testes DOM e a compilacao nao equivalem a conferir pixels em um celular.

## Evidencia local

- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/source-before.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/validation-summary.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/run-status.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/picker-tests.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/consumers-tests.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/public-tests.json
- C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa345/publicDefaults-tests.json
