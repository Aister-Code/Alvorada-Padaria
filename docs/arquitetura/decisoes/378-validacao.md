# Validação — DEC-CATALOGO-378

Fonte e aprovação em DEC-CATALOGO-378-fonte.md. Decisões e autorizações anteriores preservadas. Linha de base anterior aos ajustes, com entradas e hashes preservados na ampliação restrita do mock de testes, em qa378/source-before-initial.json, baseline-capture.json e baseline-before-test.json.

## Implementação

- Retorno gerencial por chave de item, somente em andamento. Confirmação compacta com Motivo canônico, versão/fingerprint, idempotência e trava de envio. O item volta a aguardar preparo; aceite, marca inicial do pedido, demais itens, valores, escolhas, financeiro e eventos anteriores permanecem preservados.
- Evento de retorno existente recebe identificação opcional do item. Histórico mostra o nome e Aguardando preparo, com motivo, responsável e horário. Retorno de setores permanece separado e com os mesmos identificadores/rótulos anteriores.
- No presencial, marca opcional de espera mantém o item no índice em_producao. Conclusão recusa espera; reinício autorizado por posto/unidade remove a espera e registra evento. A ação do card reutiliza os mesmos handlers para iniciar antes de concluir. Registros antigos sem a marca conservam o comportamento.
- Controles nos adaptadores compartilhados de itens do catálogo, balcão, mesa, alterações financeiras/entrega, produção e conferência física. Acesso somente ao abrir Pedido; consulta nova é desativada para quem não tem autorização gerencial. Painéis de produção reutilizam o CTA existente, sem duplicar Iniciar preparo. Grade/Lista e dia/noite usam os componentes canônicos.
- OperationalReasonField extraído do Motivo já aprovado nas DEC376/377, mantendo superfície, contorno, pulso duplo finito e preferência de movimento reduzido. Sem variante local.
- Mock de OrderItemsPreview corrigido para respeitar skip do Convex sem registrar leitura backend. Asserções de isolamento e quantidade de consultas foram mantidas. Nenhuma permissão real foi alterada.

## Validações

- 119 testes da interface aprovados, inclusive seis novos casos de motivo, Manter sem gravação, autorização, revisão concorrente, duplo toque, confirmação após resposta e reinício só do item escolhido.
- Dez testes transacionais novos de retorno e reinício, preservação dos demais itens/recibo/pagamento/aceite, motivo, unidade, permissão, conflito, repetição, bloqueio de pronto/saída e presencial permanecendo na fila. Relatório atualizado em qa378/backendItem-tests.json.
- Validação ampliada backend: 111 testes, 107 aprovados e quatro falhas antigas de convex/catalog/preparation.test.ts, cujo helper ainda chama a numeração de cestinhas retirada na DEC371. A reprodução com fontes anteriores à tarefa confirmou as mesmas quatro falhas; nenhuma regressão nova. Prova em qa378/baseline-proof.json, fontes originais carregadas e relatórios baseline-backend-tests.json/backend-tests.json. Não foram alterados esses testes ou a função retirada.
- 96 cenas visuais e 24 verificações completas de retorno/reinício em catálogo/presencial, Grade/Lista, dia/noite e larguras 320/390/1280 com fonte maior. Sem overflow, alvos menores que 44 px ou erros JavaScript; outros itens preservados e nenhuma escrita em pedido real. Evidências em qa378/visual-proof.json e capturas.
- TypeScript da aplicação e backend, ESLint, Prettier e build: resultados nos respectivos arquivos de status/log em qa378. Guard obrigatório de fechamento: npm run guard:all, com resultado em qa378/guard-status.json. Auditoria de escopo em qa378/source-audit.json.

## Ativação local

A ativação local foi concluída após as validações, com exportação completa antes/depois na pasta qa334 já autorizada, dry-run sem exclusão de índices e codegen desativado. Os documentos das 110 tabelas permaneceram iguais; configuração, schema local durante o deploy e arquivos gerados também foram preservados. Relatórios em qa378/activation-proof.json e data-proof.json; cópias 378-before-data.zip e 378-after-data.zip em qa334. Preview desktop e LAN responderam HTTP 200, com o módulo atualizado servido. Sem produção externa, staging, commit ou push.

## Propostas separadas

Encomendas: apenas espaço reservado encontrado em whatsapp/page.tsx. Propor card gerencial em Grade/Lista, prazo, especificações, sinal/saldo e integração com a produção existente, sem implementar fluxo novo nesta tarefa.

Faixa geral e chat: AdministrativeNotice mostra o total apenas na tela inicial; OperationalOrderContact já sinaliza pendência. Propor retirada da faixa duplicada e ícone na extrema direita do nome, preservando alertas de mensagens e decisões. Nenhum desses ajustes visuais foi implementado sem aprovação específica.
