# DEC-CATALOGO-420 — Implementação de Recebidos para observação no mobile

Data: 21/10/2026. Decisão de implementação: [DEC-CATALOGO-420-fonte.md](DEC-CATALOGO-420-fonte.md). Propostas validadas: DEC-CATALOGO-418 (01.01 e 00.01–00.03), DEC-CATALOGO-419 (01.02) e DEC-CATALOGO-420 (01.03 e execução do lote).

## Resultado entregue

01.01–01.03 e 00.01–00.03 implementados nos componentes canônicos, dia/noite, para observação no preview local. Recebidos inicia em Lista, com preferência própria e Grade disponível. O cartão fica resumido nas duas apresentações; uma expansão abre os itens autorizados. Escolhas e observações precedem a composição original consultável, preservando metades/Pizza inteira, quantidades, unidades e preços. A apresentação dos postos de Produção conserva a receita visível.

Aceitar/Revisar mantém a mesma instância ao abrir/recolher. Conversa/expansão são tonais; impressão e ações comerciais condicionais usam o menu compartilhado. A disponibilidade, as confirmações e as operações existentes permanecem responsáveis por autorizar cada ação.

Avisos compactos sob a busca agrupam referências tipadas do mesmo pedido e distinguem pedidos de atualizações. Eventos e fingerprints distintos continuam consultáveis; correção tem Abrir correção e não oferece Ciente. Ciência de outros avisos continua submetida ao contrato original. Metadados factuais já autorizados levam o vínculo da resposta de impedimento à sua conferência. Não há nova consulta ou ampliação de destinatários/permissões. Pendências impeditivas conhecidas também aparecem no cartão correspondente. A camada da Central preserva a fila e a busca subjacentes.

## Validações

- Linha de base: 6 suítes/130 testes aprovados antes das alterações de produto. Captura externa anterior ao contrato e captura obrigatória anterior às alterações funcionais preservadas.
- Bateria relevante: 13 suítes aprovadas na execução ampliada e 26/26 testes da página real aprovados na execução isolada com timeout de 15 s: **14 suítes/291 testes**. A execução ampliada teve dois timeouts de 5 s nesta mesma página durante concorrência; o recheck completo isolado passou, sem reduzir as asserções de aceite, autoria, versão, acesso e navegação.
- Após o ajuste final de contraste ao toque: **2 suítes/48 testes aprovados** (AdministrativeArrivalNotice e ReceptionFlow420). Incluem Grade/Lista, dia/noite, uma expansão, escopo das metades, unidade/kg, CTA estável, agrupamento por referência e ciência permitida/proibida, busca preservada e ausência de mutações ao navegar.
- Teste de projeção da Central confirma source/canAcknowledge e a referência tipada/número factual da resposta de impedimento. A mutação de ciência não foi alterada para admitir correções.
- TypeScript e build de produção aprovados; ESLint dos arquivos de implementação e da nova suíte sem erros. O build mantém os avisos existentes de tamanho de bundle e comentários de dependência.
- npm run guard:all aprovado: contrato/decisões/fontes, linha de base, allowed_files, protected_files, staging vazio, copy e primitivo canônico.
- Comparação externa com a captura anterior: somente arquivos permitidos, nenhum staging novo, branch e HEAD preservados. Sem commit/push.

### Falhas anteriores reproduzidas, fora deste lote

Dois testes de OrderActionsMenu.test.tsx (caso DEC402, dia/noite) procuram os rótulos antigos Anexar foto/áudio/vídeo. A mídia canônica atual oferece Tirar foto/Gravar vídeo e seleção pelo clipe. As mesmas duas falhas foram reproduzidas carregando os módulos anteriores ao lote por um plugin de teste externo, sem substituir os arquivos do repositório. O arquivo é protegido pelo contrato e não foi editado. Não se declara a suíte global inteira aprovada.

O teste de cestinha histórica conta apenas a consulta autorizada e seu escopo, permitindo renderizações adicionais do mesmo hook React após o registro de host. A expansão não adiciona outra consulta ou operação.

## Preview e conferência visual

Preview real: **https://padaria.local:5173/**. Backend existente confirmado como local, portas 3210/3211. As funções foram atualizadas nesse destino com codegen/typecheck do CLI desativados; a verificação TypeScript é executada no build. O executável e os dados existentes do backend foram preservados. A tentativa inicial de dev tentou baixar outro binário e foi interrompida; o push final usou explicitamente o servidor já em execução. O CLI retirou a identificação CONVEX_DEPLOYMENT de .env.local; a linha local original foi restaurada imediatamente. O arquivo temporário de acesso ao deploy foi removido, sem exposição de credenciais nos logs.

A página real abriu no navegador e mostrou login. Não foi criada sessão substituta, não foram alteradas credenciais e nenhum pedido real foi operado. O usuário observa o resultado pela sessão legítima do próprio celular.

O cenário `.codex/qa/420-mobile.html`, identificado como QA isolada/dados ilustrativos, importa os componentes reais sem Convex client, credenciais, RPC ou escrita em pedido. Em dois iframes de **360 px**, foram conferidos: Lista inicial, nomes longos, controles tonais, expansão única, escolhas/observação antes da composição, menus mobile e retorno ao cartão, avisos agrupados e Ciente apenas na resposta que admite ciência. A ação comercial ilustrativa não substitui os testes da página real com convex-test.

Evidências locais em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa420/`: baseline-tests.log, integration-tests.log, final-tests.log, page-final.log, notice-final.log, preexisting-check.log, build-final.log, lint-final.log, local-push.log, guard-final.log e scope-proof.json; screenshots mobile-expanded-day-night.png e mobile-notices-day-night.png.

## Limites e continuidade

Resultado de 01.01–01.03/00.01–00.03 implementado e verificado tecnicamente; **aceite do resultado no aparelho pendente**. Isso não valida as telas seguintes. Próximo checkpoint de revisão: **01.04 — Contato/conversa vinculada ao pedido**.

Decisões do contrato: DEC-CATALOGO-420, 419, 418, 417, 414, 413, 412, 409, 408, 407, 397, 395 e 389. As fontes de 417–419 e seus relatórios anteriores permanecem protegidos; a nova execução fica registrada neste relatório e no mapa da jornada.
