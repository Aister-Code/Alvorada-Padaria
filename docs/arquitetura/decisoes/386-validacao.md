# Validação — correção no setor e nova conferência

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-386**, **DEC-CATALOGO-385** e **DEC-CATALOGO-382**. Aprovação e fontes em [DEC-CATALOGO-386-fonte.md](DEC-CATALOGO-386-fonte.md).

## Entrega

- O formulário canônico identifica item, motivo e setor factual de origem/posto, com alternativa de separação/embalo. A necessidade de retornar preparo é explícita; uma correção sem retorno não modifica a etapa de preparo.
- Problemas ficam persistidos por pedido e geram tarefa interna à estação/setor autorizado e à gerência. O remetente acompanha o impedimento. Produção/separação mostram o acesso Correções; a Central abre a correção com pedido e unidade preservados, inclusive pelo aviso global.
- Quando exige retorno, somente a gerência autoriza. O comando reutiliza `applySectorReturn`, com os mesmos bloqueios de sessão/unidade, cancelamento, saída, serviço, financeiro, versão e revisão. Falhas não deixam retorno parcial. Nenhuma permissão de retorno foi concedida a conferidores ou postos comuns.
- Corrigido exige posto/função compatível com o item, sessão/unidade atuais e preparo concluído quando necessário. Registra autor, horário e revisão; não libera o pedido nem cria venda, recebimento, saída ou serviço. Item removido na revisão atual exige avaliação da gerência; a correção não permite liberar um pedido vazio.
- Todas as pendências devem estar corrigidas na revisão atual antes de Conferir novamente. Novo retorno ou alteração de conteúdo invalida a comprovação pertinente. A reconferência mantém a autorização de conferidor designado/gerência e só depois oferece a ação própria de entrega, retirada ou mesa.
- Avisos legados podem ser encaminhados pelo formulário novo. Um impedimento registrado pela API anterior durante o novo uso exige encaminhamento, sem permitir pular a correção por claim/refresh ou confirmação direta. Ciência do aviso é separada da resolução operacional.
- Interface compartilhada em Delivery, encomendas, Balcão, Mesas, catálogo interno, produção/separação e Central; detalhes e eventos no histórico, sem reintroduzir a seção Conferência do pedido. Componentes canônicos, textos nas confirmações e modos dia/noite preservados.

## Verificações

Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa386/`.

- **405 casos do escopo aprovados**, consolidados em `verified-tests.json`, distinguindo títulos repetidos de casos parametrizados. Relatórios: `all-scoped-tests.json`, `isolated-tests.json`, `presencial-tests.json`, `corrections-final-tests.json` e `arrival-final-tests.json`.
- A execução concorrente inicial aprovou 400/402. Dois casos excederam aproximadamente cinco segundos durante execução simultânea com build/tipos; os quatro arquivos pertinentes passaram isolados em **96/96**, sem afrouxar asserções ou aumentar timeout.
- Protocolo de correção: **15/15**, cobrindo encaminhamento sem retorno automático, autorização gerencial real, posto/unidade/sessão/designação, bloqueio financeiro, preparo pendente, múltiplos setores, conteúdo alterado, repetição, nova conferência e item removido.
- Presencial: **18/18**, incluindo retorno/correção/reconferência reais de Mesa e retirada, preservando o serviço físico posterior. Aviso global: **38/38**, incluindo motivo e abertura do pedido/unidade exatos em dia/noite sem mutação operacional.
- TypeScript e build Vite aprovados. ESLint sem erros; permanece um warning anterior de dependência `manager` no effect de AdministrativeInbox. Avisos de bundle grande e anotações da dependência zod não impedem o build.
- `npm run guard:all`: contrato e decisões ativas, baseline, arquivos permitidos/protegidos, staging vazio, fonte do catálogo e primitivos canônicos.
- Navegador com componentes reais e transporte isolado: fluxo completo de encaminhar → autorizar retorno → concluir preparo → Corrigido → Conferir novamente → ação do destino; correção de embalagem sem retorno; fila do setor e confirmações em diálogo aninhado. Mobile 320/360 px, desktop 1280 px, Grade/Lista, dia/noite, zoom normal/grande (1,08 observado), sem rolagem horizontal ou erros de console. Dados fictícios, sem comandos em pedidos reais.

## Ativação e preservação

- Backend local ativado em `http://127.0.0.1:3210`, com backup SQLite consistente (`integrity_check = ok`) e dry run anteriores. Provas privadas em `activation386/` ao lado de `qa386/`.
- Acrescentados somente campos opcionais no registro existente de conferência, sem novos índices ou codegen. Ativação com saída 0 e nenhum arquivo protegido alterado. Pedidos históricos liberados/servidos/retirados permanecem válidos.
- Frontend local: `http://192.168.1.134:5173/`, na mesma rede; recarregar páginas abertas para usar os controles novos.
- Alterações anteriores preservadas na baseline. Sem staging, commit, push, publicação externa ou alteração de permissões/cadastros.
