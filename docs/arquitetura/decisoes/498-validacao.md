# Validação DEC-CATALOGO-498

Reprodução: tocar Editar Pizza G em 497 abria Preço unitário e Excluir item antes da imagem. OrderChanges enviava ambos a editActions; PizzaBuilder colocava o slot fora da rolagem, sob o cabeçalho. OperationalItemEditor já usa a lixeira canônica no cabeçalho.

Correção: CatalogItemRemove no cabeçalho, com callback/elegibilidade e revisão preservados. O último item conserva motivo e autorização. Campo automático redundante removido; preço manual permitido continua na edição individual, dentro do corpo rolável após imagem/identificação. Produto, pizza simples e dupla usam o padrão compartilhado. O menu do pedido permanece na revisão geral. Nenhuma alteração comercial ou de backend.

O trecho de JSX dos docks entre a primeira declaração de data-catalog-bottom-dock e a confirmação de saída é idêntico ao baseline, normalizando apenas CRLF/LF. Quantidade, Salvar alterações, valor, Ajuda, proporções e tipografia preservados. Metades, retiradas, adicionais e nota mantidos.

83 testes funcionais passaram: OrderChanges (63), OrderConfiguredItemEditor (11) e PizzaBuilder (9 em execução isolada). Seis casos novos cobrem campo/lixeira, preço automático/manual, permissão e último item. TypeScript, ESLint e Prettier passaram.

Contrato estático antigo de PizzaBuilder: 48 passaram e 6 falharam. A cópia anterior à tarefa apresenta as mesmas seis falhas, comprovadas em baseline-contract.json/test.ts externos, sem substituir arquivos do projeto. Não foram alterados os contratos antigos. A execução inicial conjunta não registrou o arquivo funcional PizzaBuilder.test.tsx; sua execução isolada posterior passou os 9 testes.

Prévia real isolada: mobile 360×720 em dia/normal e noite/ampliado na pizza dupla; desktop 1280×720 no produto Misto Quente e na pizza simples. Cabeçalho canônico, imagem imediatamente abaixo e campos preenchidos conferidos. Desktop simples: cabeçalho termina y=69 e imagem começa y=69, sem overflow horizontal. Capturas/métricas em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-editor-canonico-498.

Abrangência pelo OrderChangeEditor/OrderActionsMenu: Balcão, Mesas/comandas, Delivery/Atendimento/Cardápio, Encomendas, Produção, Caixa/Financeiro e Expedição conforme autorização atual (DEC478/483). PDV e inclusão/consumo de Mesas já canônicos preservados. Não foi simulada autorização nova ou escrita comercial real.

HTTPS local certificado validado: https://padaria.local:5173/?v=498. Raiz e módulos OrderChanges/PizzaBuilder retornam 200 com a composição corrigida. Destino do atalho preservado.

Decisões usadas: DEC-CATALOGO-498, DEC-CATALOGO-462, DEC-CATALOGO-478 e DEC-CATALOGO-483. Baseline/arquivos anteriores preservados externamente. npm run guard:all registrado em guard-all.log externo. Sem staging, commit ou push.
