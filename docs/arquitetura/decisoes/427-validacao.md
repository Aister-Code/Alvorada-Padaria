# Lista e conversas dos setores recolhidos

Data: 21/10/2026. Decisões usadas: DEC-CATALOGO-427, DEC-CATALOGO-426, DEC-CATALOGO-423 e DEC-CATALOGO-337. Fonte humana e diagnóstico em DEC-CATALOGO-427-fonte.md.

## Resultado

A Lista tem divisórias de 1,5 px, com o mesmo tom #d9d1c4 no dia e --catalog-control-border à noite. O tom está no componente canônico ManagerSectorCard e atende também ao contorno da Grade. A Lista mantém linhas entre setores, sem caixas externas.

O desaparecimento do balão era consequência de os atalhos estarem montados somente dentro do conteúdo expandido; o resumo tinha apenas um ponto condicional. O cabeçalho agora recebe o OperationalStageConversations canônico para Delivery, Balcão, Mesas e Encomendas. A disponibilidade vem do snapshot autorizado existente, e o próprio diretório conserva a autorização no servidor. Pendências administrativas não recebem um chat de clientes artificial.

O balão e o expansor são botões irmãos. Mensagens abre o diretório existente sem expandir/recolher o setor ou navegar à fila. O título continua expansor; os atalhos por etapa continuam na expansão. Na Grade recolhida, os controles de 44 px ficam acima do nome/total; textos longos conservam quebra responsiva. O ponto do balão mantém o significado de conversa ativa/pendente e o status acessível correspondente.

Seleções: catalog/all para Delivery; presencial/balcao/section balcao para Balcão; presencial/mesa/section mesa para Mesas; encomendas/period all para Encomendas. Todas já eram suportadas. Nenhuma alteração de backend, credencial, permissão, unidade, consulta de escrita, dados de pedidos, histórico ou integração externa.

## Verificação

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa427.

- **17 testes distintos aprovados** nas três suítes (tests.log). Incluem os novos casos recolhidos em Grade/Lista, seleção/unidade/credencial exatas, clique independente de expansão/navegação, ausência sem disponibilidade autorizada, Encomendas e ausência de botões aninhados. As cinco regressões do diretório real cobrem autorização, paginação, agrupamento por contexto, troca de seleção e abertura do chat nativo sem escrita.
- Após o refinamento do encaixe de título/total, **12 testes das duas suítes afetadas novamente aprovados** (tests-final.log); os cinco casos inalterados do diretório já haviam passado. Sem mudança de timeout ou exclusão de asserções. A seleção do botão Agendadas foi tornada exata para não confundi-lo com o novo atalho de conversas de Agendadas.
- ESLint aprovado (lint-final.log); Prettier e build TypeScript/Vite aprovados (prettier.log e build-final.log). Avisos anteriores de anotação da dependência Zod e tamanho do bundle permanecem.
- npm run guard:all aprovado na revisão final (guard-final.log), incluindo baseline, decisões/fontes, copy, escopo, protegidos, staging, catálogo e primitivas.
- Browser: quadros de 320 e 360 px, dia/noite, com balões na Grade/Lista recolhidas. Abertura do diretório de Delivery manteve aria-expanded=false no cartão e abriu apenas o popover. Provas grade-recolhida-dia-noite.png, lista-recolhida-dia-noite.png, grade-320-dia-noite.png, lista-320-dia-noite.png e conversas-diretorio.png.
- A prévia .codex/qa/427-mobile.html usa componentes reais e um cliente de consulta explicitamente ilustrativo, sem conexão de rede/sessão. O diretório de teste retorna uma lista vazia; abertura de conversas de clientes e paginação são verificadas nas regressões automatizadas. Nenhuma credencial real, mensagem enviada ou operação em pedido real.
- scope-proof.json compara com task-start.json, capturado antes da alteração de contrato e produto: apenas allowed_files mudaram, nenhum protegido mudou, HEAD/branch iguais e staging vazio. Cópias anteriores do contrato, baseline e cinco fontes/testes preservadas. Sem staging, commit ou push.
