# Validação — CTAs de confirmação física e Correções na produção ampliada

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-387**, **DEC-CATALOGO-386** e **DEC-CATALOGO-385**. Fonte humana e alcance em [DEC-CATALOGO-387-fonte.md](DEC-CATALOGO-387-fonte.md).

## Resultado

- CTAs compartilhados: **Pedido conferido**, **Pedido reconferido**, **Preparo concluído**, **Meus itens prontos**, **Pedido servido** e **Pedido retirado**. Conferência/serviço propagados por OrderConferencePrimary/ConferenceConfirmation a Delivery, Balcão, Mesas, encomendas, catálogo interno e separação. Preparo atualizado nos controles por pedido, item e posto, inclusive catálogo e presencial.
- Mesmo OrderCorrectionQueue permanece montado com item ampliado na Produção; consulta de credencial, unidade e posto preservada. Abrir/fechar a fila não recolhe o item. Sem pendência autorizada, o próprio componente continua ocultando o acesso.
- Mantidos diálogos e confirmações existentes, inclusive “Conferir pedido”, “O pedido está completo e correto?”, “Sim, conferido”, “Não, informar problema” e confirmação de Corrigido. Nenhum registro ocorre ao abrir a conferência; liberação segue uma ação separada após confirmação válida.
- Estados, payloads, bloqueios, autoria, posto, designação do conferidor e retorno de etapa gerencial conservados. Nenhum arquivo de backend, autenticação ou permissões foi alterado; nenhuma operação em pedido real.
- Mesmos componentes, ícones e cores canônicos em dia/noite. Textos informativos de próximo passo, registros anteriores e ações de iniciar, separar, encaminhar e autorizar mantidos.

## Validações

Evidências locais em `C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa387/`.

- **343 testes aprovados em 18 arquivos do escopo**, consolidados por arquivo em `verified-tests.json`. Abrangem conferência e destinos em dia/noite, problema/correção/reconferência, preparo total/parcial, produção, Delivery, Balcão, Mesas, encomendas, catálogo interno, finanças e regressões de retorno gerencial/backend.
- Regressão nova da Produção: quatro cenários combinando dia/noite e posto específico/Todos; fila abre com item ampliado, mostra motivo e Corrigido sem autorizar retorno/liberar, fecha preservando item e sem mutação. Consulta mantém credencial/unidade/posto.
- Execução inicial: 298/303; quatro seletores novos buscavam o motivo como texto isolado, e um seletor antigo de seção também correspondia ao novo CTA. Corrigidos os seletores sem modificar comportamento de aplicação. ProductionBoard passou 17/17 e fulfillment passou 30/30 nas execuções finais.
- Verificação ampliada em duas suítes fora do escopo (catalog-reception/page e whatsapp/GroupedOperationalOrders): **19 falhas anteriores**. Comparação com as seis fontes funcionais anteriores à tarefa carregadas somente em memória reproduziu exatamente os mesmos nomes e mensagens de falha (`prior-failures-comparison.json`, `sameFailures: true`). Essas suítes conservam fixtures antigas de fila/acesso; não foram alteradas para esta tarefa.
- ESLint nos 16 arquivos TSX alterados: zero erros e zero warnings.
- Prévia no navegador com componentes reais e transporte isolado: Produção ampliada em 360 px/dia e 320 px/noite; abrir Correções e o diálogo de Corrigido, fechar mantendo item; conferência → confirmação → ação do destino; reconferência, retirada e serviço; Grade/Lista e zoom grande; desktop 1280 px. Sem rolagem horizontal e sem erro de console. Dados fictícios; capturas e medições em `visual-proof.json`.
- Frontend local respondeu HTTP 200 em `http://192.168.1.134:5173/`. Módulo servido pelo Vite confirmou os quatro rótulos de conferência/serviço novos. Recarregar páginas abertas no celular.
- Verificação de hashes: nenhuma alteração fora de allowed_files, nenhum backend alterado, staging vazio e HEAD preservado. Linha de base e cópias anteriores mantidas em qa387.
- `npm run build`: aprovado, incluindo TypeScript e Vite (saída 0; bundle em 40,62 s). Permanecem avisos anteriores de tamanho do bundle e anotações de zod.
- `npm run guard:all`: aprovado (saída 0), incluindo baseline, contrato, decisões ativas/fontes, copy, arquivos permitidos/protegidos, staging vazio, catálogo e primitivos de UI.

Sem staging, commit, push, codegen, migração, alteração de permissão ou implantação de backend. Vite local continua servindo a atualização.
