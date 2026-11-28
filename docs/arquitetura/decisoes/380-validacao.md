# DEC-CATALOGO-380 — Validação

## Implementação

- `OrderSummaryCard`: faixa única de impressão/conversa/cancelamento abaixo da identificação, quantidade e valor agrupados e centralizados e navegação própria para retorno/expansão. Grade com duas colunas e expansão em largura inteira; Lista preserva as seções independentes. Cards públicos mantêm sua apresentação.
- Chat mantém sinal de mensagem/atendimento pendente. Abrir conversa não grava nem encerra atendimento. As ações conservam seus controles originais, inclusive impressão/histórico e cancelamento autorizado.
- `ItemPreparationReturn` e `OrderActionsMenu`: atalho do preparo disponível no resumo, usando a mesma consulta/mutação já autorizada. Um item abre a confirmação; vários itens elegíveis permitem escolher um só. Motivo, versão, proteção de duplo toque e autorização gerencial preservados. Itens em andamento têm prioridade sobre retorno de um setor concluído; sem itens elegíveis, conserva o retorno setorial permitido.
- `OperationalPageHeader` e `OperationalQueuePicker`: redução de espaçamento e segunda linha ocupando a largura disponível, sem ficar presa à largura do título. Cabeçalho no fluxo normal, com busca em área separada. Áreas de toque de 44 px mantidas.

## Evidências

Diretório local: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa380`.

- `visual-proof.json`: 43 cenas e 24 verificações, sem erros. Componentes reais em ambiente isolado, larguras 320/390/1280, Grade/Lista, dia/noite e fonte normal/ampliada. Busca fora do cabeçalho, ações abaixo da data, ícones em uma linha, expansão em largura inteira, sinal do chat persistente, seleção do item, bloqueio de versão antiga e ausência de retorno para atendente sem autorização. Nenhuma gravação em pedidos reais.
- `grouped-baseline.json`: comparação usando as fontes originais, sem substituir arquivos do projeto. As duas falhas encontradas na consulta por setores já existiam: expectativa de cestinha ativa, removida pela DEC-CATALOGO-371, e dados de teste que marcavam como aceitos os pedidos ainda em revisão. Os dados agora usam `submitted/received`, preservando a verificação de ausência de leituras privadas antes da expansão; cestinhas históricas continuam ausentes. `grouped-final.json`: 12 testes passaram. A cópia original confere com o hash registrado na linha de base.
- Escopo restrito a interface, testes e registros de decisão. Sem alterações no backend, banco, arquivos armazenados, usuários, PINs, permissões ou serviços externos.

## Resultado final

- Interface: 342 testes aprovados em 16 suítes, considerando o último resultado de cada suíte. `fullUI-tests.json` conserva a execução completa, e `grouped-final.json` conserva o reteste dos dois casos antigos corrigidos. Consolidação verificável em `final-ui-proof.json`, sem ocultar os relatórios anteriores.
- Backend existente de retorno/preparo: 31 testes aprovados em 2 suítes (`backend-tests.json`). Nenhuma fonte do backend foi editada.
- Tipagem TypeScript, ESLint, Prettier, build e `npm run guard:all`: concluídos com código 0. Build somente com avisos já existentes do empacotamento.
- Auditoria: arquivos protegidos e fora de escopo preservados, staging vazio, HEAD e branch mantidos (`source-audit.json`). Decisão principal: DEC-CATALOGO-380; regras preservadas de DEC-CATALOGO-375, 378 e 379.
- Preview: HTTP 200 no desktop `http://127.0.0.1:5173/` e mobile `http://10.1.1.169:5173/`. Módulos servidos pelo Vite contêm a nova área de resumo e a nova linha do cabeçalho (`preview-proof.json`).
- QA visual e funcional realizado com componentes reais e dados isolados; nenhum pedido real foi movimentado para verificar a interface. Sem commit, staging, push ou alteração de credenciais/permissões.
