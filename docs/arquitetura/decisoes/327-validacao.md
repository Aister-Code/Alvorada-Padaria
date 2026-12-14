# DEC-CATALOGO-327 — Validação da correção de duplicidade

## Escopo vigente

Decisões utilizadas: **DEC-CATALOGO-327**, retificada pela instrução explícita do usuário para corrigir somente a duplicidade e restabelecer a Ajuda integrada original, e **DEC-CATALOGO-193**, que estabelece ícone branco antes de Ajuda, divisória e ações independentes. Fontes verificáveis em `DEC-CATALOGO-327-fonte.md`, `DEC-CATALOGO-193-fonte.md` e registros ativos em `pizza.yaml`.

A implementação anterior de Ajuda flutuante acima do rodapé foi desfeita. A aprovação atual não autoriza novos controles, textos ou fluxos. As cópias anteriores foram preservadas na linha de base externa.

| Nº  | Grupo                                      | Dia                                                               | Noite            |
| --- | ------------------------------------------ | ----------------------------------------------------------------- | ---------------- |
| 1   | Padaria: pães, bolos, biscoitos e salgados | Única, integrada                                                  | Única, integrada |
| 2   | Lanches e personalizações                  | Única, integrada                                                  | Única, integrada |
| 3   | Bebidas e opções                           | Única, integrada                                                  | Única, integrada |
| 4   | Porções                                    | Única, integrada                                                  | Única, integrada |
| 5   | Caldos                                     | Única, integrada                                                  | Única, integrada |
| 6   | Conveniência: unidade, pacote e kg         | Única, integrada                                                  | Única, integrada |
| 7   | Pizza de um sabor, salgada e doce          | Única, integrada                                                  | Única, integrada |
| 8   | Pizza de dois sabores, metades e opções    | Única no rodapé existente; contextual original onde não há rodapé | Mesmo padrão     |
| 9   | Edição de produtos e pizzas pela sacola    | Única, integrada                                                  | Única, integrada |
| 10  | Sacola                                     | Única, integrada                                                  | Única, integrada |
| 11  | Seus dados e endereços                     | Única, integrada                                                  | Única, integrada |
| 12  | Pagamento                                  | Única, integrada                                                  | Única, integrada |
| 13  | Revisar pedido                             | Única, integrada                                                  | Única, integrada |
| 14  | Envio, nova tentativa e confirmação        | Única, integrada                                                  | Única, integrada |

## Implementação restrita à Ajuda

- Reutilização de `CatalogHelpTrigger` e da variante compacta original de 72 px nas fichas de produto e pizza; variante de 92 px no checkout. Ícone, texto, cores e abertura do painel preservados.
- `CatalogActionBar` reúne as ações existentes e o segmento de Ajuda no mesmo contorno, sem colocar um botão dentro de outro. Mesma altura e divisória. A quantidade permanece separada, como antes.
- Ajuda integrada à faixa de preço existente durante a montagem de duas metades. Onde não existe faixa de ação/preço, mantém-se apenas o controle contextual original.
- O contexto compartilhado elimina as cópias no cabeçalho e no catálogo ao fundo quando existe uma superfície ativa. Sem botão flutuante novo acima das ações ou margem adicional reservada para ele.
- Quebra natural do texto existente do CTA de pizza e ajuste do espaço lateral em telas de até 340 px evitam corte ao reintegrar a Ajuda. Texto e tamanho da fonte preservados.
- Supressão durante teclado móvel e diálogos de Ajuda/confirmação preservada. A Ajuda continua na árvore da tela para navegação de teclado e retorno de foco.
- Sem mudanças em preços, unidades, dados de produtos, imagens, CTA, montagem de sabores, envio ou regras comerciais. Os arquivos desses dados e demais funcionalidades permanecem protegidos.

## Validações executadas

- Suíte de seis arquivos: **202 testes aprovados**, em 144,33 segundos: `catalogHelp.test.tsx`, `checkout.test.tsx`, `customerContext.test.tsx`, `page.contract.test.tsx`, `CatalogActionBar.test.tsx` e `PizzaBuilder.contract.test.ts`.
- Após o último ajuste lateral de integração, nova execução dos três arquivos de componentes/contratos: **129 testes aprovados**, em 13,14 segundos. São parte dos 202 acima, não casos novos.
- ESLint dos dez arquivos de código/testes alterados: **passou**, sem erros.
- `npm run build -- --outDir C:/Users/aiste/AppData/Local/Temp/alvorada-integrada-build/site`: **passou**, TypeScript e Vite. Permanece o aviso anterior de tamanho do bundle; divisão de código está fora desta tarefa.
- Execução obrigatória de `npm run guard:all`: resultado integral registrado em `qa327-integrada-guards-entrega.txt`. Verifica linha de base, decisões, escopo, arquivos protegidos, staging, copy e componentes canônicos.
- Preview real em dia/noite com texto ampliado: produto, pizza de um sabor, ambas as metades, edição, sacola e Seus dados. Em 390 × 844, Help e CTA têm a mesma altura e não há corte ou controle no cabeçalho. Conferências adicionais em 360 × 800 e 320 × 740 identificaram e corrigiram o corte do CTA na edição. Medições intermediárias anteriores à correção estão preservadas no arquivo bruto; registros com sufixo `final` mostram o resultado corrigido.
- Pagamento, revisão e envio/repetição/confirmação verificados em testes isolados nos dois temas, incluindo abertura/fechamento da Ajuda, foco e ocultação durante teclado/diálogos. Não foram enviados pedidos reais pelo preview.
- Os dois timeouts iniciais das montagens doces foram corrigidos aumentando somente o tempo do teste de integração de 10 para 20 segundos. O teste de cotação aguarda o botão habilitado antes de avançar, respeitando o carregamento assíncrono; nenhum comportamento comercial foi alterado.

Evidências locais, sob `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa327-integrada`:

- `baseline/`, `status-before.txt` e `baseline-antes-ajuste-teste.json`: estado anterior e cópias para comparação.
- `medidas.json`: registros DOM da posição, quantidade e dimensões de Ajuda.
- `produto-dia.png`, `produto-noite.png`, `pizza-um-sabor-dia.png`, `pizza-um-sabor-noite.png`.
- `pizza-dois-sabores-dia.png`, `pizza-dois-sabores-noite.png`, `pizza-segunda-metade-dia.png`.
- `edicao-pizza-dia.png`, `edicao-pizza-noite.png`, `edicao-pizza-dia-320.png`.
- `sacola-dia.png`, `sacola-noite.png`, `seus-dados-dia.png`, `seus-dados-noite.png`.
- Logs finais `qa327-integrada-tests-entrega.txt`, `qa327-integrada-final-padding-tests.txt`, `qa327-integrada-lint-entrega.txt`, `qa327-integrada-build-entrega.txt` e `qa327-integrada-guards-entrega.txt`.

## Preservação e HTTPS

O repositório já possuía alterações anteriores, registradas na linha de base. Arquivos protegidos não foram misturados a esta tarefa. Não houve staging, commit ou push.

O usuário adiou a base HTTPS para depois de finalizar os detalhes. Não houve publicação, criação de contas, compra de domínio ou migração de dados nesta correção.
