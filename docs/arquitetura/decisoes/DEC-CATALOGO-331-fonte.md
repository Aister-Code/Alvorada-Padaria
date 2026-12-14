# DEC-CATALOGO-331 — título seletor e avisos operacionais

Status: approved_later. Fonte: conversa local de 10/10/2026. Após a proposta de oito itens e comparação interativa, o usuário respondeu literalmente: “implemente”. A variante selecionada foi “Título seletor”.

Proposta integral e evidências preservadas em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa331/proposta-331.md`. Comparação aprovada: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/delivery-seletor-whatsapp-proposta.html`.

## Escopo aprovado

1. Centralizar Funções e Compartilhar cardápio na principal de cada perfil autorizado. Remover repetições em cabeçalhos operacionais e painéis internos, preservando unidade e acesso a funções acumuladas na principal.
2. Elegíveis: Delivery, Entregas, PDV, Presencial/Balcão/Mesas, Caixa, Produção, Separação e conferência, Estoque, Clientes, Usuários, WhatsApp manual, Agenda, Central Administrativa e Pendências por área. Abranger detalhes de pedidos, trabalho de separação, entrega e prestação de contas. Preservar comandos específicos e caminho para preview local enquanto HTTPS público pendente.
3. Atalho WhatsApp autorizado: Web no computador; conversa quando há telefone válido; retorno mantém contexto ERP. Sem telefone no mobile, painel manual existente. Não prometer inbox universal nem trocar conta ativa automaticamente. Normalizar apenas destino do link, sem alterar cadastro.
4. Título seletor canônico no cabeçalho, com fila/contagem no mesmo bloco, chevron e sinal de atualização. Substituir faixas equivalentes sem mudar destinos ou ações.
5. Delivery: Etapas (Recebidos/Aceitos/Em preparo/Prontos/Entregas), Setor (Separação), Consultas (Todos/Histórico). Mobile painel inferior e desktop menu ancorado. Entregas e Presencial usam a mesma apresentação com seus próprios grupos.
6. Atualizações reais do ERP sinalizadas em laranja até consulta, individual por colaborador/unidade. Texto Novo distinto da quantidade de pedidos. Nenhuma troca automática de fila, aceite ou conclusão. Não contar mensagens do WhatsApp sem API. Comunicados permanecem na Central.
7. Preservar filtros específicos de Produção, Separação e Caixa.
8. Comunicar execução sequencial: duplicidades, WhatsApp, seletor, avisos e validação dia/noite P/M/G. Preservar DNA, régua, back e altura útil da DEC330 e dock da DEC328.

## Evidências e mecanismos necessários

- `DashboardHeader.tsx:74` e `OperationalPageHeader.tsx:48`: o mesmo StaffActions aparece na principal e nos cabeçalhos internos. A nova localização substitui exclusivamente a repetição operacional das DEC311/313; permissões e ação da principal continuam.
- `StaffActions.tsx:82,149,166`: funções e atendimento/compartilhamento filtrados por credencial/unidade.
- `dashboard/page.tsx:484`: Cardápio → Ver cardápio mantém preview local sem editar dock.
- `catalog-reception/page.tsx:111,148`: oito destinos existentes; `useOrderUpdate.ts:21` mostra o aviso atual de oito segundos baseado no último evento.
- `CatalogReceptionPanel.tsx:98`, `CatalogWorkPanel.tsx:80`, `DispatchPanel.tsx:700` e `FinanceQueue.tsx:68`: cabeçalhos internos repetidos.
- `DispatchPanel.tsx:651` e `presencial/page.tsx:151,190`: destinos próprios e filtros existentes.
- `convex/catalog/tracking.ts`, `convex/operations/dispatch.ts`, `convex/venda/presencial.ts`, filas de preparação e financeiras: consultas autorizadas e fatos registrados, usados como fonte única das revisões.
- `convex/operations/manualChannels.ts`: autorização e número ativo existentes; os telefones nacionais dos pedidos requerem normalização só para wa.me.

Para persistência confiável, acrescentar recibos de leitura por operador/unidade/contexto/fila/entidade e revisão dos fatos efetivamente apresentados. A mutação de leitura confirma a revisão consultada; evento posterior não é reconhecido por engano. Não modificar escritores, estados comerciais, valores ou pedidos. Consultas históricas conservam destinos e contagens existentes; sinal de novidade concentra-se nas filas operacionais ativas, evitando varredura ilimitada do arquivo histórico.

## Limites e validação

Contrato DEC331 e baseline registrados antes dos edits funcionais; linha inicial completa arquivada em `qa331/initial-baseline.json`. Após a pergunta explícita sobre `convex/operations/baskets.ts` e `src/pages/operations/BasketQueue.tsx`, o usuário respondeu “Autorizar complemento”, autorizando sinais de novas cestinhas, registro da consulta, contrato e linha de base. O contrato foi complementado para 42 arquivos pelo capturador canônico; a evidência inicial permanece preservada para auditar todos os edits. Backend/schema limitados a recibos de consulta e tokens de revisão. Tipagem gerada permanece protegida.

Na recepção do cardápio, a consulta é registrada após abrir o detalhe real do pedido. A lista canônica paginada `OrderTracking.tsx` permanece protegida; não substituir seu renderer nem marcar versões do snapshot que não foram apresentadas. Nas listas de entrega, presencial e separação, os tokens de cada página apresentada registram a consulta. Mensagens externas do WhatsApp e consultas históricas não geram sinais de novidade.

Sem alteração de credenciais, usuários, permissões, cadastro, preços, pedidos reais, logo, login, cardápio público, dock, API WhatsApp ou publicação. Testes em banco isolado, validação visual em dados fictícios, lint/TypeScript/build e `npm run guard:all`. Sem staging, commit ou push. Resultado e limitações em `331-validacao.md`.
