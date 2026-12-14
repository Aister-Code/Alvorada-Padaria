# DEC-CATALOGO-421 — Pendências e correção enxutas

Decisão: [DEC-CATALOGO-421-fonte.md](DEC-CATALOGO-421-fonte.md). Data: 21/10/2026.

## Resultado

- Aviso tonal sem sino nem contador de atualizações. Sua abertura usa o diálogo canônico, dando espaço à lista. Cliente antecede o número factual do pedido; a correção mostra “A corrigir: motivo”. A conferência bloqueada pela correção e seu espelho automático não repetem a mesma ação; os registros, fingerprints e recibos permanecem intactos.
- Histórico pelos três pontos na pendência, na atenção do cartão e na fila de correções. O leitor já existente é reutilizado para o pedido vinculado, sem busca, ciência automática ou execução de ação. Fechar o histórico aberto pela lista retorna às pendências.
- Motivos rápidos por tarefa e “Outro” no campo canônico. A seleção produz texto legível, sem apagar a mensagem digitada. Texto e mídias ficam no mesmo compositor com contorno suave e foco acessível, dia/noite. Fotos/vídeos têm miniaturas; o áudio usa a faixa canônica. Os nomes completos e a associação cliente/pedido são preservados no arquivo e no transporte.
- Envio em Conferência e Não recebido mostra Para, em lugar dos seletores de setor/posto/retorno. O destino é projetado dos fatos da tarefa e da configuração gerencial; uma opção é automática, várias exigem escolha. O servidor revalida disponibilidade, unidade, posto, papel, versão, destinatário e autorização antes da escrita.
- Disponibilidade e substituições ficam em **Usuários → Funções e permissões → Disponibilidade e substituições**. Apenas a gerência lê/altera esse cadastro; há controle de versão, repetição segura e auditoria antes/depois. Não há disponibilidade presumida a partir de login, sessão ou cadastro ativo. Não há integração com a folha de ponto nesta fase.
- Autorização de retorno, Corrigido, nova conferência, posse do entregador, mídia privada, limites, upload e regras financeiras permanecem responsáveis pelo fluxo. Corrigido não registra recebimento nem saída.

## Compatibilidade e configuração inicial

O novo formulário exige responsável factual e configuração gerencial válida. É necessário cadastrar a disponibilidade dos responsáveis e os substitutos por posto antes de usar o novo envio automático. Sem esses dados, ele orienta a gerência e não inventa nomes.

Fatos/correções legados não são reatribuídos. O antigo contrato manual de setor continua compatível enquanto a unidade não tiver configuração de cobertura; a primeira configuração ativa a revalidação de destinatários também para chamadas antigas de reportar/recusar. O cliente novo sinaliza sua versão de roteamento e exige a configuração desde o primeiro uso. Retornos gerenciais continuam submetidos aos controles e autorizações próprios.

## Validação

A bateria ampliada cobriu 19 suítes/342 testes. 341 passaram na primeira execução; uma expectativa antiga de mostrar autoria junto ao status foi atualizada para a apresentação aprovada, mantendo o autor nos fatos históricos. A reexecução das três suítes afetadas de correção, motivo e mídias passou: **25/25**. Incluem ausência de recebimento automático, revisão/versionamento, idempotência, preservação de rascunho, texto/áudio obrigatório, leitura privada e descarte dos anexos.

Foi acrescentado um caso de resumo do espelho automático junto da correção/conferência, sem ciência ou resolução automática. A suíte final dos avisos passou **42/42**; a reexecução final da conferência passou **20/20** após enxugar o formulário. Somadas às reexecuções acima, todas as expectativas da bateria ampliada passaram, incluindo o novo caso. O build final passou; o lint dos arquivos alterados passou. Logs verificáveis: `qa421/notice-final-tests.log`, `conference-final-tests.log`, `media-final-tests.log`, `build-verified.log` e `lint-verified.log`, no diretório externo de auditoria abaixo.

As funções e os índices foram atualizados com sucesso no backend local existente, na porta 3210, com geração de código desativada. O preview permanece em `https://padaria.local:5173/`. A atualização preservou os dados operacionais, restaurou os bytes de `.env.local` e removeu o arquivo temporário de credenciais. Evidência: `qa421/local-update.log`, concluído com “Convex functions ready!”.

O fechamento passou em `npm run guard:all` (`qa421/guard-closure.log`) e na prova de escopo contra a captura original (`qa421/scope-proof.json`): 42 arquivos alterados dentro da lista autorizada, nenhum arquivo protegido alterado pela tarefa e staging vazio. O lint final também concluiu com código zero.

A QA `.codex/qa/421-mobile.html` usa os componentes reais, dados e mídias identificados como ilustrativos, sem sessão, Convex client, RPC ou escrita em pedido. Foram conferidos abertura dos avisos, menu/histórico e retorno, mensagem com contorno suave, texto digitado, mídia e Enviar visível, dia/noite em quadros de 360 px. Não representa teste da câmera/teclado físico no aparelho do usuário.

## Escopo e auditoria

A captura original anterior às alterações está em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa421/task-start.json`, com contrato e baseline anteriores no mesmo diretório. O contrato DEC421 foi registrado antes de alterações funcionais. Houve extensão explícita do contrato apenas para o rótulo canônico de OperationalTimelines; o contrato/baseline anteriores à extensão foram preservados, e a prova final comparou toda a tarefa contra a captura original, além do guard vigente.

Sem staging, commit ou push Git. Nenhum pedido real, credencial ou presença operacional foi criado/alterado para a QA.
