# DEC-CATALOGO-460 — validação das mensagens

Decisão usada: DEC-CATALOGO-460. Preservadas DEC-CATALOGO-347, DEC-CATALOGO-352 e DEC-CATALOGO-370.

## Resultado

Os avisos pontuais elegíveis reutilizam o mesmo componente e host de “Item adicionado.” do PDV, incluindo posição, teclado, escala, acessibilidade, tempo e temas. O adaptador `operationToast` conecta 38 consumidores existentes. Em 36 arquivos a única mudança é o endereço do import; o catálogo público e o financeiro também receberam os ajustes locais abaixo.

- Sucesso verde e informação âmbar duram três segundos. Erro vermelho mantém X; salvamento neutro aguarda o resultado. Tema, escala e modal de origem são capturados antes de uma ficha fechar.
- Os avisos existentes por hook e os adaptados compartilham uma apresentação. Dismiss de operação anterior não apaga o resultado de outro dono. Consumidores isolados preservam o fallback; mensagens com ações, conteúdo especial ou opções explícitas continuam no mecanismo interativo original.
- Catálogo público usa o host compartilhado, conservando a regra de não prolongar notificações duplicadas de instalação.
- Mesas, ativação/desativação de produto, divisão da conta e falhas de entrega passam a usar o aviso canônico nos retornos pontuais locais. A confirmação redundante “Salvo.” do financeiro foi removida, mantendo a confirmação específica já emitida.
- Falhas de enviar/atualizar atendimento no chat usam o mesmo erro canônico. Validação de anexo continua junto ao campo; não foi acrescentado aviso de sucesso a cada mensagem enviada.

## Cobertura funcional

PDV; mesas/comandas; clientes; produtos/preços; produção; conferência/correções; delivery/entregadores; caixa/financeiro; encomendas; Central Administrativa; pendências gerenciais; agenda; gestão/acesso; configurações do cardápio; compartilhamento/canal manual e catálogo público. Fluxos que já usavam o componente permanecem com seus emissores existentes, sem confirmação adicional.

Continuam com apresentação própria: Urgente/Pendente e autorizações, chegada/capacidade, estados Enviado/Lido, conteúdo de conversas, validações de formulário, estados de configuração que precisam ficar visíveis e mensagens que oferecem ações. Os imports diretos restantes de toast são o alerta automático de capacidade, o componente genérico de autenticação e o componente anterior do WhatsApp, cuja exportação ativa abre o inbox nativo. O Toaster original continua atendendo esses casos e mensagens interativas.

## Verificações em 26/10/2026

- 219 testes finais aprovados em 11 arquivos, incluindo nove novos testes do adaptador e os testes do provider, PDV, mesas, clientes, produtos, divisão, entrega e chat. Evidência `final-tests.json`.
- Comparação adicional de três arquivos antigos: 107 testes, 75 aprovados e 32 falhas anteriores. As fontes preservadas antes da tarefa reproduzem as mesmas falhas, pelos mesmos nomes e primeiras mensagens, sem falhas novas: 28 expectativas antigas de “Ver sacola: 1 item”, três contratos antigos de cabeçalho e um teste que espera as classes `h-11 w-11` em vez de `size-11`. Evidências `baseline-tests.json`, `current-existing-tests.json` e `baseline-comparison.json`. Nenhum teste protegido foi editado para ocultar essas falhas.
- TypeScript `tsc --noEmit -p tsconfig.app.json`, aprovado; ESLint de todos os fontes alterados, teste novo e preview, aprovado.
- `npm run guard:all`, aprovado: baseline, decisões, escopo, protegidos, staging, fonte do catálogo e primitivos canônicos.
- Auditoria AST das consultas/mutações nos arquivos alterados: mesmos argumentos antes/depois. Evidência `source-audit.json`; não substitui teste de todas as telas.
- Preview isolado `.codex/qa/460-feedback.html`: sucesso em dia, erro em noite com escala 1,25, confirmação depois de fechar ficha, X que fecha somente o erro e posição em viewports de 320 e 1280 px. Capturas PNG e testes de teclado/viewport do provider existentes aprovados. Sem confirmação física no telefone ou simulação visual de todas as 16 áreas.

## Preservação e evidências

Baseline e cópias originais foram registrados antes das edições em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa460/`. `scope.json` lista os arquivos permitidos, os 38 consumidores e as exclusões. `final-audit.json` compara o estado final com a linha de base inicial do repositório já sujo: nenhum arquivo fora do escopo ou protegido alterado pela tarefa; staging vazio; branch e HEAD preservados.

O runner da comparação lê as cópias anteriores por override em processo de teste e por leitura de fonte. Não restaura nem modifica os arquivos do projeto. Os testes usam dados fictícios e o preview não contém chamadas de gravação.

Nenhum backend, preferência de notificação, permissão, dado comercial ou PIN foi alterado. Sem staging, commit, push, envio de mensagem ou operação financeira real.
