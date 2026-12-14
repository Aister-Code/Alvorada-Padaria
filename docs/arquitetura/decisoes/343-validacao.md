# DEC-CATALOGO-343 — Identificação, edição persistida e impressões no histórico

Referência: 13/10/2026, fuso do usuário America/Manaus e operação em Rondônia (UTC−4). Decisões usadas: DEC-CATALOGO-343, 342, 341, 340, 338 e DEC-ERP-336. Fontes e aprovação registradas em DEC-CATALOGO-343-fonte.md; contrato .codex/current-task.yaml.

## Resultado dos sete itens e complemento aprovado

1. Cabeçalho canônico mostra HH:mm hoje; dd/MM · HH:mm em outras datas, com ano quando diferente, sempre em America/Porto_Velho. Relógio compartilhado atualiza na virada do dia/retorno da aba sem polling por card. Nome e metadados podem quebrar linha para conservar leitura.
2. Divisória discreta antes das ferramentas; impressora antes de conversa e ações desde aceite/encaminhamento factual autorizado. Recebidos/cancelados/público continuam sem impressão. Nenhuma confirmação física/preparo/conferência é presumida.
3. Seção aberta inteira recebe pêssego suave no dia e fundo quente discreto à noite, mantendo chevron ativo, contraste, divisores, leitura lazy e expansões independentes. Nenhuma variante por fila.
4. Item único configurado abre diretamente sua ficha canônica, com Adicionar produto secundário e cancelamento no menu compartilhado. Vários itens continuam selecionáveis na área de edição. Ajuda integrada ao rodapé, back/título/tela cheia e padrões públicos preservados. Itens legados sem configuração continuam no editor existente, sem fabricar escolhas ausentes.
5. Novo save atômico aplica edição normal somente para gerente/proprietário já autorizado e anterior a qualquer produto pronto/conclusão/saída/serviço/finalização. Demais perfis, alterações posteriores e cancelamento total conservam request/decide e suas autorizações, justificativas especiais e ajustes financeiros. Servidor determina a elegibilidade, conserva fingerprints legados e verifica configurações, unidade, revisão, concorrência e idempotência.
6. A ficha agora persiste a proposta completa no CTA e fecha somente após retorno real do servidor, distinguindo aplicada/aguardando autorização. Falha conserva escolhas; replay do mesmo conteúdo/nonce recupera resultado mesmo após a consulta atualizar o fingerprint. Conteúdo novo exige revisão. Preço manual factual permanece em edições só de quantidade/observação; escolhas comerciais usam o recálculo existente. Histórico mantém autor/data/conteúdo, sem duplicar linhas idênticas do mesmo ato direto. Não foi fabricada a alteração ausente de #000004.
7. Número sempre visível na linha Pedido, reutilizando protocolo factual, inclusive sem contagem global disponível. Agrupador de várias comandas não recebe número de pedido único. A comanda de fallback cuja consulta não expõe horário conserva o protocolo sem inferir data ou abrir lookup de outra fonte.
8. Histórico do card e Ver histórico no menu incluem emissões da ficha com ator/data/hora, usando eventos print já registrados. Conferência reaproveita a leitura carregada e retira print da lista bruta para não duplicar. Demais leitores montam somente ao abrir histórico. Não escreve, imprime novamente ou confirma saída física ao consultar.

Abrangência: Delivery/Todos, atendimento do cardápio, Balcão, Mesas, Produção, Conferência, Cestinhas, Entregas, Financeiro/Caixa e caixa legado, conforme fontes/permissões atuais. Histórico isolado da entrega também reutiliza o componente. Público, chat ERP, usuários/PINs, schema, env, configuração e gerados não foram alterados.

## Validações

- **458 casos distintos aprovados**, agregados por arquivo/nome com retentativas substituindo resultados anteriores. Prova: qa343/validation-summary.json e relatórios relacionados. Cobrem autorização direta/tardia, request/decide legado, replay/rollback, configurações, kg, preço manual, dia/noite, dados/protocolo, virada de dia/ano, público, impressão histórica, consultas lazy, unidade e filas físicas/financeiras.
- Tipos da aplicação e tipos estritos do backend afetado passaram: qa343/type-status.json (app=0/backend=0). Build passou: qa343/final-run-status.json (tests=0/build=0). Aviso preexistente de tamanho do bundle permanece.
- Lint dos **42 arquivos de código alterados** passou com zero erros e avisos. Arquivos próprios formatados; guard completo passou antes da ativação e novamente no fechamento.
- A busca estática do contrato do CTA foi adaptada ao parâmetro aprovado e seu default público preservado. Arquivo exato liberado antes da edição, hash original conferido, 1427 entradas da linha de base preservadas. Prova: qa343/contract-test-scope-proof.json. Sem literal morto para satisfazer teste.
- Uma compilação com heap de 512 MiB esgotou o limite; o comando isolado com 1024 MiB concluiu sem mudar configurações persistentes. O callback de inclusão da pizza foi ajustado ao tipo existente. Falhas iniciais de expectativas/fixtures foram corrigidas sem enfraquecer público/permissões; scrollTo ausente no jsdom foi modelado no teste, sem suprimir erros. Reteste final de 11 casos encerrou com código0, sem exceções não tratadas. O relatório JSON sozinho não foi tratado como sucesso quando a CLI relatou essas exceções.
- Auditoria independente verificou replay, preço manual, borda null/none e preservação de autorização posterior. Nenhuma operação comercial real foi usada para testar.

## Ativação e preservação

Ativação exclusivamente em **http://127.0.0.1:3210**, com codegen/typecheck da CLI desativados após validações próprias. Simulação confirmou nenhuma exclusão de índice; deploy local passou. Schema/env/config/gerados permaneceram iguais. Credencial local utilizada apenas para essa ativação, sem valor em argumentos/logs; arquivo temporário removido.

Cópias antes/depois de banco e armazenamento são byte a byte idênticas: **123230 bytes**, SHA256 **5bd9a5bb79ce7d6445914813f6703b16d22e9ececcab8bce16a6bb8ddbf76e4d**. Prova: qa343/activation-proof.json. Nenhum seed, pedido real, alteração comercial, pagamento, mensagem, aceite ou impressão física foi realizado. Sem staging, commit, push ou publicação HTTPS.

Preview e módulos atualizados responderam HTTP200 em **http://10.1.1.106:5173/**; consulta sem sessão válida foi recusada pelo backend através do proxy. Prova: qa343/preview-probe.json. A aba deste computador permanece no login: testes de componentes/temas não equivalem à inspeção visual autenticada em todos os aparelhos/escalas. A impressão física Elgin i9 USB80mm depende do equipamento conectado; o histórico descreve emissão da ficha, não confirmação física.
