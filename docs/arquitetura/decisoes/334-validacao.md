# DEC-CATALOGO-334 — Validação

Decisão principal: DEC-CATALOGO-334, aprovada pelo usuário com complemento de contraste, linhas e texto dos cards. Referências: DEC-CATALOGO-333 (cards operacionais expansíveis) e DEC-CATALOGO-308 (ciência sem resolução). Contrato e baseline foram registrados antes dos ajustes funcionais, preservando o trabalho anterior.

## Implementação

1. Ícones da timeline compacta são informativos, fora do summary. Só o chevron de 44 × 44 px expande as etapas; futuros não têm link/botão, nem mudam setor.
2. OrderSummaryCard interno utiliza tokens compartilhados: texto principal 17 px, título 20 px, apoio 15 px, valor 24 px e total 26 px na escala M. P/M/G continuam funcionando; G produz texto 18,36 px e título 21,6 px. Contorno declarado 1,5 px e divisórias têm contraste reforçado em dia/noite. Variante pública legada permanece com os tokens existentes.
3. Faixa permanente de assuntos fica apenas em currentPage dashboard. As telas internas compartilham a rota /, portanto pathname sozinho não determina a principal.
4. Detector global persistente alerta novas identidades/versões autorizadas para o gerente em telas internas; exclui login, público e provedor. Primeiro snapshot definido consolida o estoque inicial sem abrir avisos antigos. Agrupa novos assuntos, deduplica e reinicia o estado privado ao trocar sessão/unidade.
5. Ciente usa administrativeNoticeReceipts por operador/unidade/chave/fingerprint, sem responder, aprovar, recusar, assumir ou resolver a origem. Falha mantém o aviso e permite tentar novamente; versão obsoleta e destinatário não autorizado são rejeitados no backend.
6. Ver assunto abre a entrada autorizada específica por detail, mesmo fora da página carregada. A Central mantém o módulo operacional montado e preserva pedido/formulário/rolagem. Abrir o detalhe não registra ciência automaticamente.

## Validações executadas

- 100 testes aprovados, sem contar repetições: 39 de App/faixa/Central/Inbox; 18 de chegadas; 19 de backend; 24 de cards/timeline/primitivas e linhas do tempo operacionais. Relatórios externos integration.json, arrival-ui-tests.json, backend.json e cards-tests.json em qa334.
- Lint dos arquivos alterados passou.
- TypeScript do projeto passou; checagem strict/noEmit específica do backend passou com configuração externa, pois convex/tsconfig.json não existe atualmente e foi preservada essa condição.
- Build completo passou, com saída externa em qa334/build. Avisos de dependências e tamanho de chunk permanecem sem impedir a compilação.
- Conferência visual com componentes reais e dados fictícios, sem mutations de pedidos reais: dia/noite, P/M/G em 320 × 740; 390 × 844; desktop 1280 × 900. Sem rolagem horizontal ou overflow da sequência de ícones. Fonte G, pedido expandido, itens, observações, valores e CTA foram conferidos.
- Clicar no ícone futuro manteve details fechado; o chevron abriu a sequência. Aviso surgiu centralizado sem alterar foco nem texto do rascunho. Duas chegadas agruparam-se, Ciente removeu só a notificação escolhida, e Ver assunto apontou a chave correta.
- Evidências externas: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa334/mobile-measurements.json e capturas mobile-dia-M.png, mobile-320-dia-G.png, mobile-320-noite-G-card.png, mobile-320-noite-G-aviso.png e desktop-noite-G.png. Capturas não representam pedidos reais.

## Ativação local

A consulta inicial somente de leitura com credencial fictícia identificou que notificationSnapshot ainda não estava carregada no backend local existente em 127.0.0.1:3210. A ativação foi preparada fora do repositório, com codegen desativado, checagem externa, exportação antes/depois e comparação completa.

A revisão automática inicialmente rejeitou a exportação completa para qa334 por exigir autorização específica dos dados e destino. O usuário respondeu “Autorizar as cópias locais e a ativação” à solicitação que especifica banco e arquivos existentes, cópias locais antes/depois e pasta de destino. Essa autorização está registrada na fonte da DEC-CATALOGO-334.

As duas cópias completas foram salvas somente neste computador. Dry-run e ativação exclusivamente em http://127.0.0.1:3210 passaram; schema validado, nenhum índice apagado, dois índices aditivos de administrativeNoticeReceipts criados. Codegen desativado; nenhuma mutation da aplicação ou ciência fictícia foi gravada no banco real. Hashes de env, configuração local, convex.json e arquivos gerados permaneceram iguais. O arquivo temporário com a chave local foi removido.

Comparação final aprovada: os 764 documentos da aplicação permaneceram exatamente iguais antes/depois, inclusive identificadores, campos e conteúdo. Todas as 95 entradas anteriores do manifesto _tables permaneceram iguais; sua única adição foi administrativeNoticeReceipts, vazia. Arquivos armazenados: 0 antes/depois, sem mudanças. A comparação inicial que incluía o manifesto como dados apontou 859 → 860 registros; a versão final distingue corretamente a entrada de schema adicionada dos 764 registros de negócio preservados. Nenhum dado foi revertido, criado ou removido para satisfazer a comparação.

Consultas reais somente de leitura aos endpoints notificationSnapshot e detail, usando credencial fictícia, passaram a retornar “Acesso negado.” em vez de função ausente, confirmando a instalação e a autorização. Não foi usada sessão real nem registrada ciência de teste. Provas locais: qa334/local-export-comparison.json, local-endpoint-proof.json, local-protected-before.json e local-protected-after.json. Os ZIPs completos de backup permanecem na pasta local autorizada; seu conteúdo não foi publicado ou mostrado.

`npm run guard:all` passou integralmente: baseline, contrato, decisões/fonte, copy, escopo permitido, arquivos protegidos, staging vazio, catálogo e primitivas.

Sem staging, commit, push ou publicação HTTPS.
