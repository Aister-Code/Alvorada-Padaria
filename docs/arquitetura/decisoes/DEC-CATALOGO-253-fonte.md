# DEC-CATALOGO-253 — Presencial e checklist de padronização e publicação

Status: approved_later. Fonte: conversa local após DEC-CATALOGO-252, em 2026-10-05.

## Aprovação verificável

O usuário pediu substituir Atendimento por Presencial para acompanhar balcão e mesas. A proposta enumerou onze pontos: acesso Presencial com ícone de loja; Balcão/Mesas/Histórico; Venda existente; comanda por mesa e rodadas; rotas por produto; Caixa e distinção entre servido/pago; retirada do Cardápio sem duplicação; clientes compartilhados; autoria e ocorrências; DNA canônico; preservação de Matriz/Filial.

A proposta terminou: **“Sugiro começar pelo acesso Presencial, pelas abas e pelo acompanhamento real do Balcão. Depois seguimos para Mesas, integração do preparo e fechamento no Caixa, aprovando cada etapa.”**

O usuário aprovou: **“perfeito. gostaria que implementasse com o mesmo dna e design do cardapio. enumere os aspectos da pagina do gerente e seus icones, paginas, cores hierarquias, cabecalhos, rodapes, backs e demais elementos que sao elegiveis para que se ajustem. enumere por setor, abas, caixas de textos avisos... assim poderemos implementar tudo de forma padrao e sem perder cada passo ou esquecer de algo.”** Também perguntou requisitos para disponibilizar uma versão real online com duas maquinetas.

Respostas explícitas às perguntas complementares: **“Pedidos e pagamentos reais desde o início”** e **“Controle dos equipamentos e recebimentos primeiro”**. Isso define os requisitos de implantação; não autoriza publicação nesta tarefa nem simular confirmação bancária. A confirmação automática Sipag/Cielo fica futura.

## Primeira etapa autorizada

1. Substituir o acesso gerencial Atendimento por Presencial/ícone Store e conectar a página própria. Reutilizar o módulo técnico acompanhamento da equipe com apresentação Presencial, preservando IDs e acesso legado direto, sem apagar conversas ou dados. Badge de WhatsApp não é contador presencial e não será apresentado como tal.
2. Balcão, Mesas e Histórico são consultas dos pedidos presenciais já registrados, incluindo abertos; Histórico inclui pagos/cancelados. Origem balcao/garcom e modalidade consumo_local/retirada/mesa identificam a operação presencial. Origem remota não será reclassificada por retirada no balcão. A nova gestão de mesas/comandas e rodadas fica no checkpoint próprio.
3. Consultas paginadas por índice existente unit/data, com versão real da sessão, perfil gerente/atendente/caixa e unidade autorizada. Detalhe valida unidade e origem novamente; responder apenas campos necessários, sem CPF, endereço, telefone, PIN ou payload privado de auditoria. Não criar mutações/transições/vendas/recebimentos.
4. Usar a mesma unidade inicial já usada pela Venda/Clientes: primeira unidade concreta autorizada, fallback matriz para wildcard. Mostrar Matriz/Filial conforme as chaves conhecidas sem renomear dados. Troca de unidade gerencial completa permanece item do checklist; não adicionar um seletor que a Venda não acompanha.
5. Venda abre o fluxo já existente por ação explícita; nenhuma gravação ocorre ao entrar no Presencial, trocar aba, consultar detalhe ou clicar no atalho para Venda. Não alegar edição/preparo/financeiro presencial concluídos. Voltar do detalhe retorna à aba; Voltar da página retorna ao Centro de Operações. Troca de credencial desmonta o conteúdo privado.
6. Extrair o card de resumo atual de OrderTracking como componente canônico compartilhado OrderSummaryCard sem alterar DOM/classes/conteúdo da leitura do Cardápio. Presencial usa o mesmo card, CatalogReadingSurface, HeaderSurfaceBackButton, Button, OrderItemCard, TrackingBoundary e tokens atuais. Nenhuma variante de seleção, CTA intermediário ou CSS global novo.
7. O detalhe usa snapshots existentes de itens, opção/pizza/adicionais/observação, situação e total registrados; não inventar ingredientes/retiradas ausentes na estrutura legada. Linha do tempo usa autoria/horário/eventos reais, sem expor payloads ou interpretar recebimento como liquidação bancária.
8. Registrar checklist por setores e componentes com estado individual. Demais telas do gerente não sofrem redesenho global nesta primeira etapa; serão executadas conforme cada checkpoint. Pagamentos, comanda, encaminhamento de preparo, segurança global e implantação ficam identificados como pendentes, sem esconder dependências reais.

## Fontes locais e limites

- DEC-CATALOGO-251: organização Cardápio/Delivery/Lista de preços e preservação do modelo legado.
- DEC-CATALOGO-252: Pedido no lugar de Protocolo.
- DEC-CATALOGO-249: preparo canônico por setor; aplicação aos pedidos presenciais ainda pendente.
- DEC-CATALOGO-239 e matriz aprovada DEC-CATALOGO-229: sessão de 12h, permissões no servidor e autoria.
- src/pages/catalog-reception/page.tsx: cabeçalho, abas, área rolável e voltar.
- src/pages/catalog/_components/OrderTracking.tsx e OrderItemCard.tsx: cards/tipografia/detalhe.
- src/pages/acompanhamento/_components/EventoTimeline.tsx e PedidoDetalheDrawer.tsx: copy dos estados/eventos existentes.
- convex/schema.ts: índices e campos existentes de pedidos/itens/eventos, sem alteração.
- src/pages/venda/page.tsx: unidade e fluxo atual de Venda.
- src/pages/catalog/_components/checkoutBag.ts: Opção/Tamanho conforme o tipo registrado, sem chamar volume de tamanho.
- %TEMP%/alvorada-presencial253-before.json: baseline anterior suja; somente allowed_files.

## Publicação real — avaliação, não implantação

Hospedar frontend compilado por HTTPS e backend em ambiente de produção, com desenvolvimento/homologação separado, dados reais iniciais revisados, gestão de acesso, backup/restauração, monitoramento e atualização controlada. Antes de uso real, completar a proteção dos endpoints antigos (venda/pedidos, caixa/vendas, venda/delivery, venda/operadores, agenda e OJC), substituir credenciais demonstrativas, revisar login/PIN e testar isolamento por unidade. O novo Presencial protegido não protege automaticamente endpoints antigos.

Concluir etapas de atribuição/entrega, recebimento assistido, ocorrências, acerto do entregador e conferência do Caixa. Controle inicial de maquinetas: identificador físico, adquirente, responsável e movimentações; recebimento ligado ao pedido/forma/valor/equipamento/referência/autoria. Conferência operacional não equivale a crédito bancário. Esse modelo será detalhado no checkpoint correspondente, sem gravar informações de cartão ou segredos de integração.

Fontes primárias consultadas em 2026-10-05/06:

- https://docs.convex.dev/production/hosting/vercel
- https://docs.convex.dev/production/state
- https://docs.cielo.com.br/cielo-smart/docs/politica-de-integracao-camada-de-abstracao-obrigatoria

Não foi presumido modelo de terminal nem contratada API. Sem publicação externa, conta paga, staging, commit, push ou operação comercial de teste.

## Detalhamento da execução

O atalho Mesas existente encaminha à mesma página Presencial, com a aba Mesas inicialmente selecionada. O acesso direto legado continua preservado. A assinatura gerencial de conversas do WhatsApp, usada apenas pelo antigo badge Atendimento, foi retirada com esse badge; conversas e endpoints legados não foram alterados.

Os joins de itens e eventos também respeitam a unidade do pedido consultado, excluindo registros inconsistentes de outra unidade. A consulta usa apenas informações registradas; não completa snapshots ausentes com dados atuais de produtos.

## Resultado e validações

Primeira entrega concluída: acesso **Presencial/Store**, Balcão/Mesas/Histórico, atalho Mesas para a mesma consulta, detalhe de itens/snapshots/observações/situação/total, eventos com colaborador e horário e encaminhamento explícito à Venda existente. Os componentes e os tokens são os do Cardápio. Nenhuma nova comanda, transição de preparo, confirmação de recebimento ou venda foi implementada nesta consulta.

- **933 testes em 56 arquivos** na regressão completa; 61 testes da rodada específica. Os novos testes usam banco isolado e pessoas/produtos fictícios. Validam sessão fabricada/revogada/expirada, alteração de perfil/unidade/atividade, scoping e joins, dados privados ausentes, paginação intermediária, aba/credencial/detalhe, navegação e inexistência de escrita nas consultas.
- TypeScript pelo projeto atual (`tsc -p tsconfig.app.json --noEmit --incremental false`), `npm run build`, `npm run lint` e `npm run guard:all` passaram. A revisão de lint retirou a importação de moeda que ficou sem uso após a extração do card; comportamentos e copy do acompanhamento permanecem os mesmos. O aviso anterior sobre chunk grande permanece, com pacote principal de aproximadamente 1,50 MB, registrado no checklist de publicação/carregamento móvel.
- **1.299 arquivos protegidos**, duas configurações locais, schema, decisões anteriores, HEAD/branch e staging vazio preservados. Comparação do JavaScript transpilado confirma que as demais declarações de OrderTracking ficaram intactas; apenas a apresentação do módulo acompanhamento foi substituída entre os módulos existentes.
- Pacote local: **76 módulos**, com os **75 núcleos anteriores idênticos** e somente `venda/presencial.js` acrescentado. Codegen e conferência do pacote não ativaram alterações. Após os validadores, somente o backend local `127.0.0.1:3210` foi ativado. **47 tabelas e 515 registros** foram comparados antes/depois e preservados integralmente; zero novas tabelas, pedidos, vendas, logins ou operações comerciais de teste.
- Desktop `127.0.0.1:5173` e LAN `192.168.1.26:5174`: 20 verificações de rotas/módulos atualizados. Seis consultas privadas das três visões com credencial sem sessão foram recusadas entre localhost e LAN.
- QA na sessão existente do gerente: acesso Presencial, Balcão, Mesas, Histórico e retorno à aba Balcão, sem operação comercial. Layout visual e DOM conferidos em **319 px**, sem excesso de largura, abas de **44 px**. A tentativa de override desktop de 1280 px não alterou o viewport observado; override restaurado, sem alegar validação visual nessa largura. Conferência visual desktop ampliada permanece no piloto. Captura final: `%TEMP%/alvorada-presencial253-mobile.jpg`.

Provas locais: `%TEMP%/alvorada-presencial253-full-tests.json`, `-targeted-tests.json`, `-preservation.json`, `-bundle-comparison.json`, `-activation.json` e `-preview-evidence.json`. O checklist individual de setores está em `docs/arquitetura/planos/Padronizacao-Gerente-Presencial-e-Publicacao.md`. Mesas/comandas, preparo presencial, etapas 6.5/entregador/recebimentos/Caixa, segurança global e publicação real permanecem nas etapas próprias. Sem publicação externa, staging, commit ou push.
