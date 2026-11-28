# DEC-CATALOGO-307 — Centro de Atenção por área

Status: approved_later. Fonte: proposta aprovada e pedido literal do usuário em 08/10/2026 nesta conversa.

## Autorização e referência

Pedido: “excelente! seria interessante apenas fazer uma hierarquia de cores nos titulos de cada setor de resolucao, pois facilita visualmente pro mobile. substitua a palavra tratamento por outra mais adequada para o adm. implemetne”.

Referência visual aprovada Por área arquivada em docs/arquitetura/decisoes/fontes/centro-atencao-307-proposta.html; SHA-256 b21063d4eb2d402af2fe40dcd13e7e86cb5175a6ab311f0948424e349a6dab3d. O protótipo tem dados fictícios, que não serão inseridos no ERP.

## Proposta aprovada

Centro de Atenção particionado em Catálogo, Pedidos e atendimento, Produção e estoque, Financeiro e caixa, Acessos e sistema; prioridade dentro de cada área. Situações Abertas, Em análise (substitui Em tratamento), Histórico. Busca, seletor de área e filtros recolhíveis de data, colaborador, unidade e tipo. Pendências do mesmo produto agrupadas, cada problema acompanhado individualmente. Toque abre detalhe contextual, ações para editar, iniciar análise, salvar correção, resolver, cancelar solicitação e apagar somente registro manual/duplicado, conservando histórico e produto. Cancelar edição descarta rascunho. PIN conserva Aprovar/Recusar. Pendências automáticas precisam ser corrigidas na origem e verificadas antes do encerramento; não podem ser apagadas/canceladas para ocultar problema. Motivo, autor e data nos encerramentos, reabertura conforme origem.

## Aplicação no sistema existente

1. Reutilizar OperationalPageHeader/ReadingSurface (DEC-299), OperationalDialog (DEC-214), Button/Input/Select e ProductRowEditor. Superfícies neutras, Poppins, títulos e leitura canônicos, bordas finas, CTA laranja e toque mínimo 44 px. Cinco cores discretas de título derivadas do DNA atual: oliva Catálogo, terracota Pedidos, verde oliva Produção, ocre Financeiro e grafite Acessos; pares claros para a noite. Cor de setor não representa urgência.
2. As fontes verificáveis atuais são bag.observations (produtos e apontamentos documentais), pinReset (solicitações por unidade) e registros manuais gerenciais. Não inventar falhas automáticas em pedidos/caixa/produção: permitir apontamento manual nas cinco áreas, com origem identificada, mantendo vazios reais.
3. Extrair coletor de observações existentes sem alterar regras comerciais. Acrescentar armazenamento por unidade e chave estável, eventos auditáveis e controle de versão. Resolução automática verifica condição atual no servidor; confirmação documental guarda a decisão gerencial; registro manual exige justificativa para encerrar/cancelar/apagar. Apagar é arquivamento de registro, nunca remoção do produto, pedido, usuário ou evento. PIN usa mutações existentes com suas autorizações, sem expor hashes/credenciais; acrescentar apenas auditoria de conclusão para o histórico.
4. Consulta e filtros privados, validação de gerente/sessão/unidade e escopo Matriz do catálogo preservados. Registros de outra unidade nunca se misturam. Paginação aplicada após filtros/agrupamento de todo o conjunto. Não modificar preços, catálogo estático/imagens, clientes, pedidos, regras de caixa nem credenciais existentes.

## Preservação e verificações

Baseline anterior completo em C:/Users/aiste/AppData/Local/Temp/alvorada-307-before/initial-baseline.json. Somente allowed_files da tarefa. Testes de autorização/unidade, ciclo manual, concorrência, condição automática persistente, histórico, filtros, ações de PIN e editor existente; lint, TypeScript, build, guard:all e QA visual móvel dia/noite com dados isolados. Ativar funções apenas no backend local já utilizado pelo ERP; nenhuma publicação externa, staging, commit ou push.

## Implementação e validação — 08/10/2026

Centro de Atenção integrado ao novo painel por área, com Em análise, busca, filtros recolhíveis, prioridades e detalhe canônico. A visão geral mostra até três grupos de cada área com contador completo; Ver todas seleciona a área e permite paginar vinte grupos por vez. Não há inserção de exemplos na base. Catálogo e PIN são as fontes automáticas atuais; as cinco áreas aceitam apontamento manual.

Persistência gerencial em managerIssues/managerIssueEvents, com controle de versão e snapshot de auditoria. Correções de produto reutilizam ProductRowEditor: registrar análise, salvar na origem e verificar a condição no servidor. Resolver não oculta condição automática ainda presente. Cancelar/apagar ficam restritos a apontamentos manuais; apagar arquiva e conserva histórico. Conferência documental exige decisão escrita. PIN preserva autorizações e handlers existentes, acrescentando autor/data do encerramento e verificando o resultado de Aprovar/Recusar.

100 testes distintos em nove arquivos passaram; o coletor original de bag.observations e o editor na Lista de preços permanecem compatíveis. ESLint, TypeScript da aplicação, tipagem estrita dos módulos de backend, build e guard:all passaram. O build mantém os avisos anteriores de tamanho do bundle e anotações de dependência.

QA isolada com componentes reais e mutações desabilitadas: larguras verificadas de 320/360 px nos temas dia/noite, e desktop de 1280 px. Sem transbordamento horizontal; controles de pelo menos 44 px; filtros, detalhe documental, ações manuais, edição/cancelamento de produto e Voltar conferidos. Capturas em TEMP/alvorada-307-mobile-dia.png, mobile-noite.png, mobile-detalhe.png, mobile-acoes.png e mobile-editor.png (todos com prefixo alvorada-307).

Funções ativadas somente no backend local http://127.0.0.1:3210. Exportações anteriores/posteriores confirmam os mesmos 699 registros de aplicação: 79 tabelas anteriores, 81 posteriores, com as duas novas tabelas gerenciais vazias. Nenhum produto, preço, imagem, usuário, sessão ou pedido alterado na ativação. Comparação de hashes preservou os 1804 arquivos existentes fora do escopo, HEAD, branch, staging vazio e configurações privadas. Sem staging, commit, push ou publicação externa.
