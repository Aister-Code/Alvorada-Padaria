# DEC-CATALOGO-445 — Validação do PDV e Mesas

Decisão implementada: DEC-CATALOGO-445. Preservadas DEC-CATALOGO-444 (alterações operacionais e financeiro), DEC-CATALOGO-443 (fechamento vazio) e DEC-CATALOGO-440 (identidade das mesas).

## Resultado

- Sem mais vendidos ou sugestões quando a busca está vazia. Pesquisa por nome/código interno existente; quantidade à direita, padrão 01 e confirmação explícita ✓ Lançar.
- Escolher produto seleciona a quantidade inteira. Unidades podem ser digitadas diretamente, inclusive 8 e 15. Peso mantém validação decimal. Produtos configuráveis conservam tamanho, complementos e pizza nos configuradores existentes.
- Inclusão só ocorre em Lançar/Enter. Sucesso restaura 01 e foco na busca; falha conserva a seleção. Proteção contra clique repetido, revisão/versão e repetição da mesma operação.
- Cupom compartilhado: tocar na linha abre quantidade, observação com contorno suave, subtotal, Retirar item e Salvar. Configurações continuam acessíveis por Opções do produto no PDV.
- Rascunhos usam edição atômica com preço registrado no servidor. Retirada mantém a linha cancelada e os fatos anteriores. Itens enviados usam o fluxo operacional existente, incluindo proteções de preparo, pendências e financeiro.
- Histórico registra colaborador, tela, ação/item/quantidade, observação e valores antes/depois nos campos consumidos pela linha do tempo existente. Não cria segunda ocorrência para a mesma retirada.
- PDV conserva revisão e confirmação do pedido; Mesas conserva envio da rodada, fechamento e outras contas. Recebimento financeiro mantém seu fluxo existente. Esta entrega não transforma Confirmar pedido em recebimento.

## Verificações funcionais

118 testes distintos em 11 arquivos, executados em grupos sequenciais. Incluem controles compartilhados, telas com mutações reais em banco isolado, segurança e servidor:

| Arquivo                                   | Testes |
| ----------------------------------------- | -----: |
| OperationalQuantityField.test.tsx         |      2 |
| OperationalSaleReceipt.test.tsx           |      3 |
| OperationalSaleEntry.test.tsx             |      2 |
| OperationalRegisteredLineEditor.test.tsx  |      2 |
| OperationalItemEditor.test.tsx            |      7 |
| src/pages/presencial/TablesPanel.test.tsx |     28 |
| src/pages/venda/cart.test.tsx             |      8 |
| src/pages/venda/security.test.tsx         |      9 |
| convex/venda/cart.test.ts                 |     14 |
| convex/venda/mesas.test.ts                |     41 |
| convex/venda/lineEdits.test.ts            |      2 |

Casos relevantes: selecionar → foco/seleção 01 → digitar 15 → lançar uma vez; falha/repetição sem duplicar; editar/remover com revisão concorrente; unidade indevida; rascunho versus item enviado; recebimento financeiro concorrente bloqueando edição/retirada antes da atualização do status; fechamento sem consumo; snapshots de peso consistentes; histórico projetado com valores antes/depois; conservação das opções do produto. Testes antigos foram adaptados ao acesso pela linha, conservando os cenários de entrega, revisão, recuperação e segurança.

## Preview e servidor local

Preview direto: https://padaria.local:5173/.codex/qa/445-mobile.html?frame=day . Botões de teste PDV, Mesa 12 e Dia/Noite. Versão comparativa em 445-mobile.html. As telas reais VendaPage e TablesPanel usam adaptador isolado, dados demonstrativos e bloqueio de escritas reais. Nenhum atendimento, pagamento ou pedido real foi operado no teste.

Verificação no navegador: 15 pães a R$ 1,00 = R$ 15,00; edição para 8 = R$ 8,00. Mesa 12 à noite: 15 leites a R$ 4,00 = R$ 60,00, editados para 8 = R$ 32,00. Conferidos retorno do foco e 01 após sucesso, editor, feedback e larguras de iframe 320/390 px (área interna desconta a barra de rolagem), sem transbordamento horizontal do aplicativo.

Não há campo EAN no cadastro atual. O teste 4001 é código interno demonstrativo, não cadastro de código de barras real nem leitor de câmera.

Sincronização das funções no backend existente http://127.0.0.1:3210, com codegen desabilitado, sem migração ou execução de mutações de negócio. O CLI removeu automaticamente a variável de seleção local de .env.local; foi restaurada usando os metadados locais existentes. Na sincronização final, preservar integralmente o arquivo de conexão antes/depois. Nenhuma credencial foi publicada.

## Escopo e fechamento

Linha de base original externa: C:/Users/aiste/AppData/Local/AlvoradaERP/qa445-implementation/before.json . Contrato e linha de base oficial registrados antes das edições de aplicação. Evidências, logs, capturas e comparação final no mesmo diretório externo. Nenhum staging, commit ou push.

Verificações de fechamento: TypeScript tsc -b, ESLint e Prettier dos arquivos alterados, npm run guard:all e comparação independente com a linha de base original. O registro pizza.yaml conserva a formatação existente, sem reformatação do documento inteiro.
