# DEC-CATALOGO-292 — Cadastro dos trinta produtos fotografados
Status: approved_later. Fonte: conversa local de 2026-10-07.

## Autorização verificável
O usuário perguntou “inseriu no cardapio cvomo as demais?”. Após a explicação de que os quatro bolos já estavam cadastrados e os outros trinta produtos tinham apenas as imagens prontas, autorizou: **“implemnte”**. A implementação proposta na conversa inclui cadastro e fotos em Cardápio, Lista de preços e PDV, com R$ 1,00 provisório por novo produto, valor anteriormente aprovado para todos os novos itens em DEC-CATALOGO-288.
À pergunta sobre Cueca virada, Pão caseiro e Pão sovado, respondeu **“Produzidos pela Alvorada”**. À pergunta sobre Pipoca PIPOP Ninho e Ovomaltine, respondeu **“Produzidas pela Alvorada”**. Os outros vinte e cinco são embalados de terceiros, cuja marca e natureza constam das fotos originais e nomes identificados em DEC-CATALOGO-289 e 290; origem revendido.
As aprovações de imagens e limpeza de validade constam em DEC-CATALOGO-289, 290 e 291. Reutilizar os trinta JPEGs finais exatamente como estão; nenhuma nova geração ou retoque.

## Escopo e correspondência
Usar somente categorias canônicas existentes: três massas em Padaria, cinco bebidas prontas em Bebidas, vinte e dois itens de conveniência em Conveniência. Não criar subcategorias, variações ou novos textos públicos. Nomes básicos e sabores seguem as fotos e as confirmações do usuário; pesos distintos permanecem no nome das duas Deline. Fotografias das bebidas continuam na pasta de assets conveniencia, independentemente da categoria comercial.
Preço base 1, status confirmado para o valor provisório explicitamente autorizado, ativo e sem destaque, migrationStatus aplicado_com_pendencias; mesma pendência de revisão de custo/preço usada nos bolos. Sem receita, descrição, composição, estoque inicial ou nova configuração de disponibilidade. Venda simples por unidade fotografada. Preservar as sete categorias, todos os sessenta e três produtos anteriores, seus preços, noventa e quatro opções, adicionais, regras e demais dados.

| ID | Nome | Categoria | Origem | Imagem |
| --- | --- | --- | --- | --- |
| CON-001 | Pipoca Ovomaltine | CONVENIENCIA | produzido | /catalog/conveniencia/pipoca-ovomaltine-v1.jpg |
| CON-002 | Pipoca Ninho | CONVENIENCIA | produzido | /catalog/conveniencia/pipoca-ninho-v1.jpg |
| CON-003 | Trento Milk | CONVENIENCIA | revendido | /catalog/conveniencia/trento-milk-v1.jpg |
| CON-004 | Trento Massimo Nuts | CONVENIENCIA | revendido | /catalog/conveniencia/trento-massimo-nuts-v1.jpg |
| CON-005 | Trento Massimo Branco com Cookies | CONVENIENCIA | revendido | /catalog/conveniencia/trento-massimo-branco-com-cookies-v1.jpg |
| CON-006 | Trento Cheesecake de Morango | CONVENIENCIA | revendido | /catalog/conveniencia/trento-cheesecake-de-morango-v1.jpg |
| CON-007 | Trento Morango | CONVENIENCIA | revendido | /catalog/conveniencia/trento-morango-v1.jpg |
| CON-008 | Trento Massimo Duo | CONVENIENCIA | revendido | /catalog/conveniencia/trento-massimo-duo-v1.jpg |
| CON-009 | Trento Massimo Dark | CONVENIENCIA | revendido | /catalog/conveniencia/trento-massimo-dark-v1.jpg |
| CON-010 | Bis Original | CONVENIENCIA | revendido | /catalog/conveniencia/bis-original-v1.jpg |
| CON-011 | Margarina Deline 250 g | CONVENIENCIA | revendido | /catalog/conveniencia/margarina-deline-250g-v1.jpg |
| CON-012 | Requeijão Batavo | CONVENIENCIA | revendido | /catalog/conveniencia/requeijao-batavo-v1.jpg |
| CON-013 | Mistura de requeijão Carolina | CONVENIENCIA | revendido | /catalog/conveniencia/mistura-requeijao-carolina-v1.jpg |
| CON-014 | Manteiga Freitaslac | CONVENIENCIA | revendido | /catalog/conveniencia/manteiga-freitaslac-v1.jpg |
| BEB-005 | Kapo Uva | BEBIDAS | revendido | /catalog/conveniencia/kapo-uva-v1.jpg |
| BEB-006 | Kapo Morango | BEBIDAS | revendido | /catalog/conveniencia/kapo-morango-v1.jpg |
| CON-015 | Manteiga Tourinho | CONVENIENCIA | revendido | /catalog/conveniencia/manteiga-tourinho-v1.jpg |
| CON-016 | Margarina Deline 500 g | CONVENIENCIA | revendido | /catalog/conveniencia/margarina-deline-500g-v1.jpg |
| CON-017 | Cream cheese Philadelphia | CONVENIENCIA | revendido | /catalog/conveniencia/cream-cheese-philadelphia-v1.jpg |
| CON-018 | Margarina Qualy | CONVENIENCIA | revendido | /catalog/conveniencia/margarina-qualy-v1.jpg |
| CON-019 | Batavo Morango | CONVENIENCIA | revendido | /catalog/conveniencia/batavo-morango-v1.jpg |
| CON-020 | Batavo Coco | CONVENIENCIA | revendido | /catalog/conveniencia/batavo-coco-v1.jpg |
| BEB-007 | Dydyo Laranja | BEBIDAS | revendido | /catalog/conveniencia/dydyo-laranja-v1.jpg |
| BEB-008 | Dydyo Cola | BEBIDAS | revendido | /catalog/conveniencia/dydyo-cola-v1.jpg |
| BEB-009 | Tampico Frutas Cítricas | BEBIDAS | revendido | /catalog/conveniencia/tampico-frutas-citricas-v1.jpg |
| PAD-005 | Cueca virada | PADARIA | produzido | /catalog/padaria/cueca-virada-v1.jpg |
| PAD-006 | Pão caseiro | PADARIA | produzido | /catalog/padaria/pao-caseiro-v1.jpg |
| PAD-007 | Pão sovado | PADARIA | produzido | /catalog/padaria/pao-sovado-v1.jpg |
| CON-021 | Bubbaloo Hortelã | CONVENIENCIA | revendido | /catalog/conveniencia/bubbaloo-hortela-v1.jpg |
| CON-022 | Trident Melancia | CONVENIENCIA | revendido | /catalog/conveniencia/trident-melancia-v1.jpg |

## Implementação autorizada
Acrescentar os trinta produtos à fonte canônica (versão 001.8; total 93 produtos e 94 opções) e vincular seus documentKeys ao mapeamento de imagens já consumido pelo Cardápio, Lista de preços e seletor operacional. Conservar prioridade da foto configurada no cadastro. Reutilizar UI e primitivas existentes sem alteração de markup.
Atualizar contagem rígida do guard e adaptar regressões de fonte/imagens e Lista de preços. Validar catálogo e sacola, preparo, encaminhamento e seleção no PDV, tipagem, build e guard:all.
Inserção somente no backend local existente em http://127.0.0.1:3210, com snapshot integral anterior e posterior. Verificar ausência de nomes/slugs/IDs antes de criar. Usar createMaster interno existente, criando somente os trinta registros novos; não reaplicar migração geral. Sincronização do código local em cópia temporária com codegen desabilitado; preservar API gerada, schema e configuração do checkout. Verificar todos os registros anteriores e arquivos protegidos. Não fazer staging, commit ou push.

## Fontes locais
- docs/arquitetura/decisoes/DEC-CATALOGO-288-fonte.md: preço provisório e integração anterior de bolos.
- docs/arquitetura/decisoes/DEC-CATALOGO-289-fonte.md: dez nomes, fotos e estilo aprovado.
- docs/arquitetura/decisoes/DEC-CATALOGO-290-fonte.md: vinte nomes, fotos e identificação das massas.
- docs/arquitetura/decisoes/DEC-CATALOGO-291-fonte.md: versões finais sem carimbos.
- docs/arquitetura/decisoes/DEC-CATALOGO-251-fonte.md: Lista de preços e seleção PDV existentes.
- convex/catalog/alvoradaCatalogData.ts; convex/catalog/products.ts; src/pages/catalog/_components/catalogProductImages.ts; src/pages/price-list/page.tsx; src/pages/catalog/_components/OperationalProductPicker.tsx: estruturas canônicas reutilizadas.

## Resultado e validação — 2026-10-07
- Implementados os trinta registros no backend local 3210: vinte e dois em Conveniência, cinco em Bebidas e três em Padaria. As duas pipocas e três massas têm origem produzido; demais vinte e cinco, revendido. Todos ativos, sem opções novas, preço base provisório de R$ 1,00 e migrationStatus aplicado_com_pendencias.
- Fonte canônica 001.8 com 93 produtos e 94 opções. Comparação integral com a fonte anterior confirmou preservação dos 63 produtos antigos, categorias, opções, complementos, configurações e regras. Os mapeamentos compartilhados vinculam as trinta fotos finais em Cardápio, Lista de preços e seletor operacional/PDV; fotos explicitamente configuradas continuam prioritárias.
- Sete arquivos de teste, 100 testes aprovados: migração, sacola, preparo, imagens, Lista de preços, seletor operacional e seleção de preço no PDV. O teste de imagens passou novamente (15 testes) após correção de tipagem do fixture. Busca por Pipoca Ninho, Kapo Uva e Pão sovado confirmou foto, R$ 1,00 e encaminhamento ao PDV sem gravar venda ou pedido.
- Build de produção e TypeScript da aplicação aprovados; tipagem estrita da fonte/migração Convex e ESLint dos seis arquivos de código alterados aprovados. npm run guard:all aprovado. Build apresentou apenas avisos existentes de tamanho de bundle e anotações de dependência.
- Consultas públicas reais confirmaram os trinta produtos vendáveis, origem e preço corretos, ausência de opções e trinta URLs JPEG com HTTP 200. Conferência do Cardápio no navegador confirmou sete itens de Padaria, cinco novas bebidas e vinte e dois de Conveniência; fotos de massas, bebidas e Batavo carregadas corretamente.
- Snapshot integral anterior e posterior: 79 tabelas; 576 documentos anteriores preservados exatamente; 606 documentos finais, com somente os trinta produtos autorizados acrescentados. Nenhum documento alterado/removido, tabela nova ou inclusão inesperada. Os 1.553 arquivos fora do escopo foram preservados; branch/HEAD mantidos e staging vazio.
- Evidências em C:/Users/aiste/AppData/Local/Temp/alvorada-292-before/: backend.zip, backend-after.zip, worktree.json, preflight.json, created-products.json, insertion-verification.json, database-preservation.json, file-preservation.json e cardapio-batavo.png. Logs de testes, build, tipagem, lint, deploy e guards em C:/Users/aiste/AppData/Local/Temp/alvorada-292-*.log.
- Decisões usadas: DEC-CATALOGO-292, 288, 289, 290, 291 e 251. Nenhum staging, commit ou push realizado.
