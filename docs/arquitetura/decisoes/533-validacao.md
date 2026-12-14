# Validação — DEC-CATALOGO-533

- 225 testes únicos aprovados em 8 arquivos, incluindo 10 casos da DEC533. Nenhuma falha nova após os ajustes.
- 42 testes antigos de interface continuam falhando por expectativas anteriores do layout. As mesmas falhas foram reproduzidas carregando DispatchPanel da baseline original, reconstruído e validado pelo SHA-256, sem restaurar nem modificar os arquivos do projeto. Não foi declarado teste global aprovado. Relatórios: validation-summary.json e baseline-tests.json.
- Backend: pendência bloqueia liberação com e sem expectedCourierVersion; resolve_issue preserva atribuição e conferência válida; preparo em papel preserva recebedor e quadrados. Permissão, versões, idempotência, troco e separação de pagamento permanecem testados.
- Interface: Resolver pendência abre diretamente o formulário canônico, sem escolha intermediária, sem liberar ou confirmar por efeito colateral. Ausência de permissão mantém espera. Conferência pendente exige quadrados e a versão atual do conteúdo.
- Visual real em Convex isolado: mobile dia com entregador escolhido e pendência, solução e retorno à ficha expandida com Liberar para entrega; mobile com Conferir para entrega e checklist real; desktop noite ampliado com preparo em papel, quatro quadrados preservados e mesma atribuição. Nenhum pedido real alterado nesses testes.
- Lint dos arquivos alterados e npm run guard:all: resultados nas evidências lint.log e guards-final.log. O fechamento depende do guard aprovado.
- Tipos: somente os 17 diagnósticos anteriores dos cinco testes protegidos; nenhum novo diagnóstico. Não foi declarado build global aprovado.
- Publicação somente no backend local, destino 127.0.0.1:3210. Saúde do atalho verificada pela página raiz HTTPS em loopback, com certificado validado. Resultados finais: deploy.log e loopback-health.json.
- Baseline original com 2602 entradas preservadas; staging vazio; sem commit ou push.

Evidências visuais: mobile-liberar.png, mobile-conferir.png, desktop-solucao-noite.png e desktop-liberar-noite.png em qa-entrega-533.

Fechamento: npm run guard:all aprovado; lint aprovado; funções Convex locais prontas; entrada HTTPS com status 200 e certificado validado. Os controles DEC532 foram arquivados; apenas o registro do contrato atual na nova baseline foi capturado após a aprovação. Os outros 2601 registros anteriores permanecem idênticos.
