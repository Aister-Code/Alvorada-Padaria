# DEC-CATALOGO-335 — Validação da implementação

Data: 10/10/2026. Decisões usadas: DEC-CATALOGO-335, DEC-CATALOGO-334, DEC-CATALOGO-333 e DEC-CATALOGO-331. Escopo aprovado em [DEC-CATALOGO-335-fonte.md](DEC-CATALOGO-335-fonte.md). Contrato e linha de base foram registrados antes das alterações funcionais; alterações anteriores do repositório foram preservadas.

## Seis pontos concluídos

1. Cards internos resumidos com nome/horário, item resumido e valor. Faixa de ícones informativa; referências e detalhes na expansão. Cestinhas vêm exclusivamente dos registros reais. Impedimentos e informações essenciais do setor continuam visíveis. O componente público conserva seu ramo anterior.
2. Aceitar ao lado do total nos pedidos recebidos elegíveis. Reutiliza autenticação, revisão/versionamento e bloqueio de toques repetidos. Revisar expande o pedido que exige conferência. Aceite não recebe pagamento.
3. Busca Nome, celular ou pedido no servidor, respeitando unidade, perfil, posto e atribuição de entrega, antes da paginação final. Mudança de busca reinicia páginas, seleção e expansões. Busca de Mesas não apresenta ocupação desconhecida como livre; configurações mantêm a consulta completa de ocupação.
4. Chat por pedido com telefone válido, autorização whatsappAttendance existente e canal ativo. Link abre um rascunho; nenhum envio, troca de conta ou conclusão de conversa acontece automaticamente.
5. Registro manual por pedido A responder → Em atendimento → Atendido, responsável, versão e eventos idempotentes. Ponto laranja persiste em A responder/Em atendimento e no seletor da fila correspondente. Contagem de pedidos continua separada de conversas. Consulta, ciência administrativa, aceite, pagamento e mudança de etapa não encerram conversa.
6. Integração em Delivery/Atendimento, Todos por setor, Preparo, Conferência, Entregas, Caixa, Balcão/Mesas, Histórico e cestinhas. Receita, mesa/comanda, responsáveis e impedimentos foram preservados. Mesas agregadas/livres não recebem chat/aceite. O Caixa antigo conserva seu fluxo de fechamento; o estado manual é acessível no card sem alterar o modal protegido.

## Validações executadas

- Root: 28/28 testes em cinco suítes, incluindo estado manual, propriedade da conversa, conflitos/idempotência, ausência de efeitos comerciais, controles irmãos sem botões aninhados e resumo informativo dia/noite. Evidência: qa335/root-tests-final.json.
- Delivery/catalog: 67/67 testes em cinco suítes nas rodadas finais. Incluem aceite atualizado por assinatura reativa, autoria, bloqueios e reset de consulta.
- Outras telas: 134/134 testes em dez suítes nas rodadas finais. Incluem Mesas filtradas e permissões/ações financeiras existentes.
- Backend consolidado: 240/240 testes em dez suítes, sem duplicar reexecuções. Busca verificada além de 29 solicitações, 25 pedidos presenciais e 100 registros do caixa. Evidência: qa335/backend-validation-summary.json. Quatro suítes adicionais da primeira rodada (overview, fulfillment, finance, baskets) também passaram e não tiveram alterações posteriores.
- ESLint: componentes compartilhados e testes novos, dez arquivos Delivery/catalog, doze arquivos das demais telas e dezoito fontes backend aprovados.
- TypeScript strict final do frontend: aprovado, sem emissão/incremental. Backend strict de dezoito fontes, incluindo schema/manualOrderContacts: aprovado.
- Vite build externo ao repositório: aprovado. Avisos não bloqueantes de anotações da dependência Zod e tamanho do chunk principal permanecem.
- Revisão independente somente leitura: sem achados concretos P1/P2 em autorização, isolamento, paginação, idempotência e caminho público customerHistory.
- Guard obrigatório npm run guard:all: aprovado; repetido após o fechamento para verificar escopo e arquivos protegidos.
- Conferência visual com componentes reais e dados fictícios isolados: dia/noite, celular de 320 px com fonte G, celular de 390 px com fonte M, expansão e viewport desktop de 1280 px. Sem rolagem horizontal no desktop; valor/aceite legíveis no celular. Estado manual e responsável conferidos; ponto do chat removido apenas após Marcar Atendido. Nenhum pedido real foi usado para aceite ou conversa nessa conferência.

Algumas expectativas antigas de testes foram alinhadas a fatos comerciais já existentes, sem mudar essas regras: conferência antes de Prontos, estado público accepted e evento conference. A falha histórica submitted/accepted já consta em qa330/baseline-acceptance-tests.log:17–26; as projeções anteriores estão em qa320/before/convex/catalog/tracking.ts:121 e qa321-322/before/convex/catalog/tracking.ts:135–136. Os hashes de attendanceOrders, requests e fulfillmentHelpers protegidos coincidem com a linha de base. Um teste avulso de TypeScript dos arquivos backend de teste encontrou sete erros antigos de fixtures; eles não foram ampliados ao escopo. As fontes strict e as suítes runtime acima passaram.

## Ativação local e preservação

Somente backend local http://127.0.0.1:3210. Autorização prévia do usuário: “Autorizar as cópias locais e a ativação”. Cópias completas antes/depois na subpasta qa334/335 do diretório local já autorizado.

- Dry-run, validação de schema e ativação concluídos. Nenhum índice removido; quatro índices adicionados nas duas tabelas manuais.
- Comparação das exportações: 96 → 98 tabelas; 764 → 764 documentos de aplicação; todos os documentos anteriores preservados por conteúdo. Tabelas novas vazias, sem migração de pedidos existentes. Armazenamento de arquivos preservado.
- Credenciais/configuração e arquivos gerados mantêm os hashes anteriores.
- Endpoints manualOrderContacts:pending e tracking:operatorQueue com search confirmados instalados e recusando credenciais fictícias. Nenhuma credencial real ou mutação de aplicação usada nessa prova.
- Nenhum staging, commit, push, publicação HTTPS ou mensagem WhatsApp realizado.

Evidências externas em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa335 e qa334/335 (local-export-comparison.json e local-protected-after.json).

## Uso do alerta

Sem API/webhook, o ERP não detecta novas mensagens do WhatsApp. Ao identificar uma mensagem, abrir a conversa do pedido e selecionar Marcar A responder. Depois, Assumir atendimento e, ao concluir, Marcar Atendido. Apenas essa conclusão explícita retira o sinal persistente. O usuário continua recebendo e respondendo mensagens no WhatsApp.
