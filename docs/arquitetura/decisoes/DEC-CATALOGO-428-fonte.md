# DEC-CATALOGO-428 — Pedidos inicia sempre em Lista, com setores recolhidos

Status: approved_later. Data: 22/10/2026.

## Fonte humana verificável

Pedido: “configure para abrir no modo lista, porem com todas retraidas (assim tbm para o grade). obs: creio que o nome Pedidos pode ter um destaque maior, pois é a referencia da tela, correto? o q vc sugere?”

Esclarecimento solicitado: “Ao voltar à tela Pedidos, você prefere começar sempre em Lista ou lembrar o último formato escolhido? Em ambos, os setores começarão recolhidos.” Resposta humana: **“Sempre começar em Lista (recomendado)”**.

## Implementação autorizada

- Toda entrada no painel Pedidos deve iniciar em Lista com todos os setores recolhidos, inclusive Encomendas e Pendências. Não recuperar a antiga preferência Grade do aparelho para esse painel.
- O operador pode selecionar Grade durante o uso. A troca entre Lista/Grade recolhe os setores; clicar no formato que já está selecionado não interfere na expansão manual.
- Escolher o formato é estado de apresentação da tela atual, sem sobrescrever preferências salvas das filas. Reutilizar OrderQueueViewControl com modo controlado opcional: consumidores existentes continuam usando armazenamento e sincronização atuais; somente ManagerSummary fornece o estado local inicial Lista.
- Atualizações dos dados não recolhem uma seção aberta nem alteram o formato enquanto o operador permanece na tela. Voltar à tela cria a nova apresentação inicial Lista/recolhida.
- Preservar as divisórias, contornos, balões de conversa e navegação autorizados nas DEC427/426/423, dia/noite. Nenhuma alteração de layout dos cartões, campos, login, backend, autenticação, permissões, pedidos, consultas ou integração externa.

## Título: proposta ainda sem implementação

Diagnóstico verificável: ManagerSummary usa catalogReadingTextClassName no título Pedidos; o token --catalog-reading-text equivale a 14 px na escala normal. Os títulos de setores usam --catalog-text-lg, 18 px. Por isso o nome da tela tem menos destaque que os setores.

Sugestão comunicada: Pedidos como título principal de 22 px, negrito, cor atual e escala de leitura respeitada, mantendo os controles de formato secundários e sem moldura adicional. O usuário pediu uma sugestão; essa alteração visual aguarda validação específica. **Não alterar a tipografia do título nesta tarefa.**

## Verificação

Capturar baseline antes de editar. Testar entrada com preferência antiga Grade, reentrada, troca de formato, seções recolhidas, expansão manual preservada nas atualizações e independência das filas. Reexecutar os testes do seletor canônico, preservando a persistência dos demais consumidores. Verificar os dois temas nos componentes reais de fixture existente protegido. Executar lint, build e npm run guard:all. Sem novos fixtures, credenciais reais, operações em pedidos, staging, commit ou push.
