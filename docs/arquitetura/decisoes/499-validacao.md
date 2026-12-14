# Validação DEC-CATALOGO-499

Implementada confirmação Excluir este item? com Solicitado por:, Cliente e Estabelecimento. Seleção única obrigatória usando CatalogChoiceMarker; sem justificativa escrita. Cancelar/fechar mantém a edição preenchida. No último item, Revisar cancelamento conserva a escolha no resumo e o cancelamento só ocorre no comando final existente. Pedidos com outros itens continuam na revisão antes de salvar. Entradas sem permissão permanecem bloqueadas.

O campo reason já existente recebe a origem escolhida; origens diferentes em exclusões de uma revisão são preservadas como Cliente e Estabelecimento. Remoção de inclusão ainda não persistida não inventa histórico comercial. OrderItemRemoval usa as mesmas escolhas e inclui reason na assinatura de retry. O cancelamento integral iniciado por outros comandos conserva seu contrato próprio. Sacola/PDV novo e consumo não registrado não foram modificados.

## Testes e verificações

- Execução inicial: 98 testes, 97 aprovados e uma falha antiga de OrderChangeReview sobre presença de campo de preço automático. Um plugin externo carregou a cópia de OrderChanges anterior à tarefa na posição original, sem trocar arquivos do projeto: a mesma falha foi reproduzida (7/8 passaram). Evidências tests.json, baseline-review.json e baseline.vitest.mjs.
- Após correção da tipagem dos testes, os 73 casos dos arquivos alterados OrderChanges/OrderItemRemovalDialog passaram. Depois do ajuste de altura, os 6 testes do diálogo foram repetidos e passaram. Os demais arquivos inicialmente aprovados continuam sem mudanças funcionais posteriores.
- Mais 2 casos com funções reais em banco isolado passaram: exclusão mantendo outro item e exclusão do último; originador persistido, snapshot histórico com sabores/retiradas/nota, total remanescente, etapa aberta e repetição do mesmo operationId sem duplicação. O teste identifica o produto persistido pelo nome comercial, pois o backend gera sua chave, e verifica ingredientes na grafia normalizada existente. Evidências persistence.test.ts/json; timeout de 20s apenas no teste externo de persistência.
- Total de verificações únicas aprovadas: 99, com 1 falha antiga comprovada. TypeScript, ESLint e Prettier passaram. O serializador puro compartilhado tem exceção local documentada de Fast Refresh; o marcador visual continua único.
- Mobile 360×720: dia/normal, confirmação com outros itens e Estabelecimento marcado; noite/ampliado, último item e Cliente marcado; revisão do último item sem Motivo do cancelamento livre. Desktop 1280×720: seletor, bloqueio até escolher, sem inputs de texto nem overflow; ambos os botões do rodapé têm 44px. No mobile, os botões crescem juntos quando o CTA ocupa duas linhas.
- Capturas e relatórios: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-solicitante-exclusao-499. O preview 499 reutiliza o transporte seguro da sessão 498 em memória na porta 5216. Nenhuma função foi implantada, nenhum dado comercial real foi alterado.
- HTTPS da rede https://padaria.local:5173/?v=499: raiz e os três módulos afetados responderam 200 com certificado validado e a seleção nova disponível.

Decisões usadas: DEC-CATALOGO-499, DEC-CATALOGO-498, DEC-CATALOGO-478 e DEC-CATALOGO-483. Baseline do repositório sujo preservado. npm run guard:all registrado em guard-all.log na pasta externa. Sem staging, commit ou push.
