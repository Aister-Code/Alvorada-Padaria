# DEC-CATALOGO-375 — Retorno em ícone e próximo destino nos botões

Status: approved_later. Aprovação explícita do usuário em 16/10/2026 nesta conversa: “aprovado, implemente os cinco pontos de retorno em ícone e botões com o próximo destino em todos os elegíveis, na Grade e Lista, no modo dia e noite, mantendo as autorizações e comunicando cada etapa concluída.”

Proposta imediatamente anterior aprovada:

1. Retorno em ícone: seta de voltar uma etapa, imediatamente antes do chevron de expansão. Retirar a linha extensa acima do telefone. Identificação “Retornar etapa”.
2. Confirmação objetiva: “Retornar o pedido #000001 para Em preparo?”, botões “Manter” e “Retornar”. Usar destino real permitido; quando houver mais de um, permitir escolhê-lo nessa janela.
3. Conferência: Delivery “Pronto para entrega”; Balcão “Pronto para retirada”; Mesas “Pronto para servir”. O clique continua registrando conferência com responsável e horário.
4. Ações seguintes claras: “Receber pedido” → “Sair para entrega” → “Confirmar entrega”, cada qual registrando sua própria ação e preservando os bloqueios existentes.
5. Aplicar nos elegíveis em Grade/Lista e dia/noite, com permissões, histórico e confirmação verde após salvar preservados.

Evidência visual: screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-bd396acd-3a34-4634-9d8f-f2d26283b8de.jpg`. Mostra a linha de retorno antes do telefone no card expandido de Entrega. Fontes anteriores e linha de base preservadas em `qa375/before` e `source-before.json` na pasta de visualizações desta conversa, antes das alterações funcionais.

## Implementação autorizada

Reutilizar OrderSummaryCard e OrderActionsMenu canônicos. Nos cards integrados de Grade, fornecer um ponto compartilhado junto ao expansor para o ícone único de retorno autorizado, disponível recolhido e expandido; não criar consultas ou variantes por fila. Na Lista e demais cards sem expansor geral, colocar o mesmo ícone na faixa de ações. Não introduzir novo expansor na Lista. Remover a ação textual de retorno do corpo integrado, preservando ações comerciais distintas e histórico. Menus autônomos sem card continuam oferecendo a ação identificada e abrem a mesma confirmação. Preservar todos os consumidores: atendimento, produção, expedição, caixa e mesas autorizados.

O ícone só aparece com availability.canApply e destino permitido. A janela apresenta o pedido factual quando o número estiver disponível, o destino real e os botões Manter/Retornar; não inventar um destino anterior nem tornar destinos alternativos sequenciais. Preservar motivo e validações já exigidos pelo retorno, fingerprint, estado ocupado, bloqueio de duplo toque, retentativa idempotente, recusa de acesso e histórico. Abrir/fechar ou Manter não grava. Confirmação verde somente após sucesso do comando existente, sem antecipar atualização visual do pedido.

Alterar somente o texto do CTA canônico de confirmação da conferência conforme destino; estados “Conferido”, autor/horário, avisos, timeline e eventos históricos continuam factuais. Não trocar o efeito release por navegação, atribuição de entregador, recebimento ou saída automática. Trocar “Motoboy Saiu” por “Sair para entrega” e padronizar “Confirmar entrega” nos controles compartilhados e no acesso de acompanhamento equivalente, sem mudar handlers ou autorizações. Preparação, pagamento e encerramento permanecem separados.

Decisões vigentes: DEC-CATALOGO-374, 373, 372, 371, 370 e demais autorizações mantidas no contrato. Somente DEC375 refina a apresentação desses controles. Nenhum backend de produção, schema, índice, usuário, PIN, permissão ou dado real pode ser alterado. Sem deploy backend, publicação HTTPS, staging, commit ou push.

Validar Grade recolhida/expandida e Lista em dia/noite, tamanhos mobile/desktop e fonte maior; posição e unicidade do ícone, destino factual, Manter/fechar sem gravação, sucesso verde somente após retorno, erro/retentativa/conflito, permissões e preservação de consultas/handlers. Rodar regressões de retorno, conferência e entrega em banco fictício; TypeScript, lint, formatação, build e `npm run guard:all`.
