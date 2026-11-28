# DEC-CATALOGO-438 — Validação do cabeçalho presencial

Data: 22/10/2026. Decisões utilizadas: **DEC-CATALOGO-438**, **DEC-CATALOGO-432** e **DEC-CATALOGO-429**. Aprovação e proposta delimitadas em `DEC-CATALOGO-438-fonte.md`. Contrato: `.codex/current-task.yaml`, tarefa `cabecalho-presencial-hierarquia-438`.

## Resultado

- Mesas/Balcão identificados pelo setor real. Título canônico de 22 px, com escala de leitura. Cabeçalho compacto com Voltar, título, Cardápio autorizado e menu geral existente. Ajuda, Saúde e Histórico e central reutilizam os componentes e o callback existentes; preferências continuam no perfil da principal.
- Etapa e contagem em um único seletor canônico de superfície, com chevron. Sem segundo ícone de filas, faixa repetida ou botão Limpar filtro. Todas as mesas/Todos do balcão preservam o retorno à visão geral. Contexto combinado e Histórico conservam identificação factual.
- Lista antes de Grade no conteúdo, com preferência atual das filas preservada. PDV movido para o menu contextual vertical, com o mesmo callback e as mesmas permissões. Quebra organizada dos controles nas menores larguras, sem comprimir o texto nem reduzir os alvos.
- Conversas da etapa visíveis como Mensagens. Um único slot de correções contextualizado por `orderSectorLabel`, reaproveitando a consulta autorizada. Autorizações urgentes e seus efeitos continuam no aviso global canônico. Nenhuma consulta extra de correções, ciência ou alteração de tarefa pela apresentação.
- Opções explícitas dos componentes canônicos preservam consumidores anteriores. Backend, schema, autenticação, catálogo e regras do pedido não foram editados.

## Verificações

1. **184 testes distintos aprovados em oito suítes**: página presencial, picker, cabeçalho, avisos administrativos, conversas por etapa, Lista/Grade, navegação da App e cabeçalho principal. Incluem isolamento da correção por setor, preservação de autorização global, Cardápio autorizado, menu geral, callback da central, conversa da seleção, PDV contextual e navegação sem mutações. Na execução concorrente, um teste anterior de impressão excedeu 5 s; a suíte presencial foi repetida isoladamente e os 33 testes passaram. As outras sete suítes passaram na execução conjunta.
2. **TypeScript e build de produção aprovados**, além do ESLint dos arquivos funcionais/testes alterados e da formatação. Build conserva os avisos de dependências e tamanho do bundle, sem erro de compilação. Logs em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa438`.
3. **Componentes reais no navegador**, em uma prévia isolada, sem autenticação no backend e com escritas operacionais bloqueadas. Verificados seletor único, fechamento e retorno de foco, menu geral com Histórico e central/Saúde/Ajuda e PDV no menu contextual. Aviso ilustrativo de Delivery não entra no resumo de Mesas.
4. **Seis medições responsivas**, dia e noite: 320 px com leitura grande, 360 px normal e 390 px pequena. Nenhum overflow horizontal do documento interno. Títulos medidos: 23,76 px, 22 px e 20,68 px, respectivamente. Cabeçalho de 69 px. No caso mais estreito com leitura ampliada, os quatro controles da barra mantiveram 44 px de altura. Evidência `mobile-metrics.json` e imagem `cabecalho-mobile-dia-noite.png` na pasta externa da tarefa.
5. **Pedidos de teste preservados**, consulta somente leitura: #000007/Mesa 12 e #000008/Mesa 13 continuam com os mesmos hashes do pedido e dos dois itens registrados na DEC437. Coca-Cola 600 ml e total R$ 33,00, sem troca antecipada. Evidência `test-orders-preserved.json`.
6. **Escopo comparado à baseline anterior da tarefa**, preservando modificações antigas, branch e HEAD. `npm run guard:all` valida contrato, decisões ativas, arquivos permitidos/protegidos, staging vazio, copy, catálogo e componentes canônicos. Sem staging, commit ou push.

## Preview e retomada do teste

ERP real: `https://padaria.local:5173/`. Os componentes atualizados estão no servidor local existente; atualizar a tela do celular para conferir o cabeçalho e continuar depois em Mesas → Servidos → pedido #000007.

Comparação isolada dia/noite: `https://padaria.local:5173/.codex/qa/438-mobile.html`. São dados ilustrativos; esta página não executa a troca no atendimento real. As preferências de escala da prévia usam somente o operador fictício QA438 no armazenamento local, sem modificar preferências de um operador real.
