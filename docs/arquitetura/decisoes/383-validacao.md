# DEC-CATALOGO-383 — Validação

Decisões utilizadas: DEC-CATALOGO-383, DEC-CATALOGO-256 e DEC-CATALOGO-338.

## Entrega

- Apresentação canônica das conversas nativas: estado neutro, laranja, azul ou verde, sempre acompanhado de texto. Reutilizada nos acessos por pedido, listas por etapa, caixa de entrada e cabeçalho do chat.
- Mensagem recebida não lida tem sinal próprio. Atendimento ativo continua azul após leitura, sem representar por si só uma nova mensagem.
- Última resposta mostra o autor da mensagem e leitura efetiva pelo cliente. O responsável atual não é usado como substituto do autor. Abrir uma lista, ler como operador ou concluir atendimento não confirma leitura do cliente.
- Saúde começa recolhida em cada abertura do menu; expande por toque e não se fecha automaticamente durante a leitura.
- Aparência e zoom compartilham o formato do menu do perfil. Aplicados no painel, atendimento, cabeçalhos operacionais, acessos legados de caixa/acompanhamento, login, administração e Ajuda do catálogo. O adaptador anterior de escala delega ao mesmo controle.
- A escala operacional acompanha o usuário entre telas e portais. Atualizações de outras preferências preservam o zoom atual e os demais campos salvos. O catálogo público mantém suas próprias preferências.

## Autorizações e compatibilidade

Os gates de chat, cliente/pedido, funções, unidades e sessões não foram alterados. A autoria é lida de uma mensagem já pertencente à conversa autorizada; a leitura utiliza o estado factual atualizado por markRead. Os novos campos de retorno são opcionais. Não há alteração de esquema ou migração de dados. Listar conversas continua sem mutação de leitura ou atendimento.

## Validações

- 191 testes distintos executados: 184 aprovados e sete falhas preexistentes confirmadas contra as cópias anteriores, sem nova falha.
- As falhas anteriores são quatro contratos antigos do catálogo (dock, link WhatsApp, ordenação de botões de fechar e edição de produto) e três expectativas da região Pendências no painel de gerente/proprietários. Os resultados e comparações estão em regression-proof.json, baseline-tests.json e baseline-dashboard-tests.json.
- Verificação final das preferências: nove testes aprovados e as mesmas três falhas anteriores do painel. Nenhuma nova falha.
- Tipos do frontend e backend alcançados pelo projeto TypeScript, lint dos arquivos do escopo, build e npm run guard:all verificados.
- Formatação dos arquivos novos e previamente formatados verificada. Nos três arquivos legados não formatados anteriormente, a formatação alheia ao ajuste foi preservada.
- Componentes reais verificados em navegador isolado: Claro/Noite, larguras solicitadas 320/390/1280, tamanho normal/ampliado, conversas por etapa, menu do perfil, abertura manual de Saúde e propagação do zoom ao cabeçalho interno. Em 320, documento e largura útil de 305 px coincidiram; diálogo entre 8 e 304 px. Em 1280, documento de 1280 px e diálogo entre 532 e 964 px. Sem erros de console. A inspeção utiliza dados fictícios e não equivale a operar um celular físico.

## Ativação local

Backup SQLite íntegro preservado antes da ativação. Simulação e ativação somente em http://127.0.0.1:3210, com geração de código desativada e sem exclusão de índices. Esquema, arquivos gerados e configurações locais protegidas permaneceram iguais. O frontend é servido pelo preview existente.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa383.

Sem staging, commit, push, publicação externa ou operação de pedidos, mensagens e permissões reais na validação.
