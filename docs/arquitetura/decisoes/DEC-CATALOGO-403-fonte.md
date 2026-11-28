# DEC-CATALOGO-403 — Motivo obrigatório por texto ou áudio

Status: approved_later. Data: 20/10/2026.

## Aprovação humana

O usuário perguntou se áudio poderia substituir o motivo escrito sem precisar digitar também. Foi proposta a regra texto ou áudio, permitindo ambos, com gravação concluída ou arquivo selecionado, ouvir/refazer/remover, confirmação somente após envio válido, fotos/vídeos complementares, leitura privada na correção e histórico e validação também no servidor. Sem transcrição ou comunicação externa.

Aprovação explícita: “Aprovado, implemente texto ou áudio como motivo obrigatório em todos os elegíveis, dia e noite, validando no servidor e mantendo permissões, autorização gerencial, Corrigido, nova conferência e comunicação externa em espera.”

## Fontes verificáveis e alcance

- DEC402-fonte e 402-validacao.md, reasonMedia.ts/Contracts e os três consumidores OrderActionsMenu, ItemPreparationReturn e OrderConferenceBoard são as fontes do transporte privado, reservas, autoria, pedido, unidade, finalidade e ciclo de correção já implantados. Aplicar nos consumidores compartilhados de Delivery, Produção, Separação, Balcão, Mesas e Encomendas que já permitem esse motivo/anexo. Não ampliar para motivos financeiros, cancelamentos ou outros fluxos sem mídia operacional.
- Esta aprovação substitui somente a exigência de texto junto ao áudio de DEC402: motivo válido é texto de três a 500 caracteres OU ao menos um áudio válido. Ambos podem ser usados juntos; texto complementar conserva o máximo de 500 caracteres. Foto ou vídeo isolados não satisfazem o motivo.
- Reutilizar OperationalReasonField e informar “Escreva ou anexe um áudio. Fotos e vídeos são complementares.” somente nos consumidores com mídia. Não alterar outras instâncias do campo. Rascunho deve ser áudio concluído/arquivo validado, nunca gravação ainda ativa. Remover o único áudio sem texto válido bloqueia novamente a confirmação. Enviar só ao confirmar, preservar reintento e cancelamento, sem CTA intermediário novo.
- Servidor confirma tipo, estado pronto, storage, autoria, pedido, unidade, finalidade e expiração antes da vinculação atômica. Reservas, arquivos de terceiros, fotos/vídeos, arquivo apagado, arquivo inválido e IDs reaproveitados não substituem motivo. Idempotência de comando aceito continua válida. O retorno gerencial originado de problema em áudio reutiliza apenas evidência já vinculada à correção exata, com checagem local; nunca aceita referência anexada arbitrária pelo cliente.
- Persistir o texto original vazio quando o motivo for só áudio, sem fabricar texto para contornar validação. O rótulo de apresentação “Motivo em áudio” identifica o conteúdo no histórico e nas correções. Impedimento/sumários continuam sinalizados para não liberar o pedido por texto vazio; evidência e autor/data permanecem acessíveis pelo transporte privado já existente.
- Reutilizar chatFileKind, useAudioRecorder, ChatMedia, limites e assinatura do chat. Gravação no navegador exige contexto seguro; arquivo de áudio continua no HTTP local. Sem ativar HTTPS, serviço de transcrição, push, túnel, domínio, hospedagem ou envio externo.

## Validação e ativação

Registrar árvore suja e hashes antes de editar. Cobrir texto, áudio sem texto, ambos, foto/vídeo sem texto, ausência de motivo, gravação ativa/remoção, envio falho/reintento, reserva não enviada/expirada/cancelada e evidência de outro pedido/autor/finalidade. Cobrir retorno por pedido/item, relatório do conferidor, autorização gerencial posterior, Corrigido e nova conferência, além da privacidade e permissões existentes. Validar componentes em dia/noite e largura móvel, tipos/build, lint e npm run guard:all.

Ativar somente no backend local após backup SQLite e dry run conforme 402-validacao.md. Não alterar esquema, dados de negócio, operadores, configuração privada ou arquivos gerados. Não usar pedidos reais para QA, nem staging, commit ou push.
