# Pedidos sempre inicia em Lista recolhida

Data: 22/10/2026. Decisões usadas: DEC-CATALOGO-428, DEC-CATALOGO-427 e DEC-CATALOGO-423. Solicitação e resposta explícita “Sempre começar em Lista” em DEC-CATALOGO-428-fonte.md.

## Resultado

ManagerSummary inicia a apresentação local em Lista e a expansão em null. Encomendas e Pendências recebem igualmente expanded=false. Trocar entre Lista/Grade recolhe os setores; clicar no formato já selecionado não recolhe uma abertura manual. Atualizações dos dados preservam a apresentação e a seção aberta. Reentrar na tela restaura Lista/recolhida.

OrderQueueViewControl aceita opcionalmente view/onViewChange em conjunto para o modo controlado, reutilizando exatamente o mesmo markup, estilos, ícones e alvos. Apenas o painel Pedidos usa esse modo. Outros consumidores continuam com persistência, sincronização entre controles/abas, fallback de armazenamento e comportamento anteriores. A preferência antiga do painel não é apagada nem utilizada para sua entrada; a preferência das filas permanece independente.

Contornos, divisórias, balões, autorização, consultas, autenticação, backend e dados reais preservados. O título Pedidos permanece visualmente igual: a recomendação de 22 px/negrito está documentada como proposta aguardando validação específica, sem implementação nesta tarefa.

## Verificação

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa428.

- **21 testes aprovados** nas suítes ManagerSummary e OrderQueueLayout (tests.log). Cobrem preferência antiga Grade ignorada, entrada/reentrada em Lista recolhida, recolhimento na troca, preservação de expansão manual em atualização dos dados, clique no formato já selecionado e modo controlado sem gravar preferência. Regressões das filas mantêm armazenamento, sincronização, fallback, rascunho, montagem e ações.
- Testes antigos foram ajustados somente nas expectativas de entrada aberta/persistência do painel que foram substituídas pela decisão humana atual. Os casos de conversas recolhidas agora selecionam Grade pelo controle real para testar esse formato, em vez de depender da preferência antiga.
- ESLint, Prettier e build TypeScript/Vite aprovados (lint.log, prettier.log e build.log). Avisos anteriores de anotação da dependência Zod e tamanho do bundle preservados.
- npm run guard:all aprovado (guard.log), incluindo baseline, contrato/decisões/fontes, copy, escopo, protegidos, staging e componentes canônicos.
- Prévia existente protegida .codex/qa/427-mobile.html, com componentes reais e respostas ilustrativas: entrada em Lista com todos os setores mostrados recolhidos nos dois temas; abrir Delivery e trocar para Grade recolheu os cartões; recarregar após Grade retornou a Lista recolhida. Evidências entrada-lista-recolhida.png, grade-recolhida.png e reentrada-ax.txt. Não houve uso de credencial real, login ou operação em pedido.
- preservation-proof.json confirma título Pedidos e markup visual do seletor canônico textualmente preservados.
- scope-proof.json compara com task-start.json antes da alteração do contrato: apenas arquivos autorizados mudaram, nenhum protegido mudou, HEAD/branch preservados e staging vazio. Contrato, baseline e quatro fontes/testes anteriores preservados. Sem novos fixtures, staging, commit ou push.
