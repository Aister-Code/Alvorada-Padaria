# Retorno com etapa, destino e motivo multimídia

Data: 20/10/2026. Decisão da tarefa: **DEC-CATALOGO-402**, com aprovação em [DEC-CATALOGO-402-fonte.md](DEC-CATALOGO-402-fonte.md). A preservação do fluxo anterior segue as fontes das decisões 395–397.

## Resultado

- Modal por pedido e por item apresenta Etapa atual, setor responsável, destino elegível em Retornar para e resumo do efeito antes de Manter/Retornar. A classificação atual reutiliza readServiceJourney, a mesma projeção das filas, em vez do texto genérico Em preparo ou conferência.
- A escolha física é restrita ao preparo elegível do item ou à conferência liberada. Conferência reabre sem reiniciar o preparo. O setor responsável continua independente, conforme a aprovação anterior. Argumentos novos são opcionais; comandos antigos conservam seus defaults e assinaturas quando não há dados novos.
- Foto, áudio por arquivo, vídeo e gravação pelo gravador existente acompanham o motivo escrito obrigatório. Não há envio na seleção. Upload e comando têm reintento estável; limite de cinco arquivos, MIME/tamanho/assinatura verificados no servidor, cancelamento e expiração de reservas. Gravação direta mantém o requisito de HTTPS e a alternativa de arquivo no HTTP local.
- operationalReasonAttachments é uma tabela aditiva, com dois índices. Retornos e correções guardam referências opcionais. O arquivo é vinculado atomicamente ao confirmar; não se reutiliza anexo de outro autor, pedido, unidade, finalidade, reserva expirada ou registro já vinculado. Nenhuma conversa de cliente é criada e nenhuma credencial é persistida na tabela.
- Histórico e Correções exibem anexos por leitura privada sob sessão/unidade/função e destinatário/posto atuais. A busca ocorre apenas ao expandir; não há URL pública de storage. O autorizador canônico da conferência é reutilizado, incluindo a recusa após perder o papel operacional mesmo com atribuição antiga. Cancelar o formulário não apaga evidência já vinculada.
- O transporte HTTP privado foi extraído do chat para um único adaptador reutilizado, preservando seu protocolo e validações. A rota operacional tem proxy local próprio; padaria.local usa o mesmo acesso privado da rede local, sem permitir uma origem externa. Corrigido, nova conferência, confirmação gerencial, motivo e bloqueios existentes permanecem.

## Validações

**287 testes aprovados em 17 arquivos no consolidado**, sem falhas finais. O consolidado substitui arquivos inteiros por sua última execução completa aprovada, sem misturar casos parciais. Evidência: qa402/consolidated-tests.json, core-tests-final.log, regression-final.log, isolated-regressions.log, media-ui-final.log e authorization-final.log.

As verificações cobrem os fluxos existentes de retorno, preparo, autorização, Corrigido e reconferência, balcão/mesa/catálogo, produção e notificações internas. Incluem os novos casos de etapa factual, destino de conferência com preparo intacto, responsável diferente, texto obrigatório mesmo com arquivo, imagem/áudio/vídeo privados, finalidade, autor/pedido/unidade/sessão/posto, perda do papel operacional, limite/tipo/tamanho/assinatura, replay, cancelamento, expiração, leitura sob expansão e alternativa de áudio em HTTP. Os testes anteriores de mídia do chat também passaram.

Uma execução ampla junto do build atingiu o limite existente de cinco segundos em OrderJourney e CatalogWorkPanel. Ambas as suítes completas passaram na execução isolada de um worker, totalizando 20 casos, sem aumentar timeout, desabilitar teste ou enfraquecer asserção. Os logs preliminares foram preservados. A primeira rodada também detectou a espera assíncrona desnecessária no envio sem arquivos e expectativas antigas do seletor por item; a implementação preservou o envio anterior sem anexos e os testes passaram com o seletor de destino aprovado.

Build TypeScript/Vite aprovado; checagem adicional de tipos dos testes e lint/Prettier aprovados. A configuração externa de tipos recebeu as declarações Vite que faltavam na primeira montagem; nenhuma fonte de produto foi alterada para ocultar esse diagnóstico. Permanecem somente os avisos anteriores de anotações da dependência Zod e tamanho do bundle.

## Prévia e ativação local

Prévia isolada com componentes reais e transporte/dados fictícios: retorno → Correções do setor → confirmação Corrigido → Aguardando nova conferência, sem liberação automática. Modo dia em 360×800, painel com 342 px e sem overflow horizontal; modo noite em 320×740 com escala 1,08, painel/conteúdo de 302 px e rodapé dentro da viewport. Capturas em qa402/retorno-dia.png, retorno-noite-320.png e corrigido-nova-conferencia.png; medidas em visual-proof.json. Não houve teste físico de microfone/câmera no celular nem edição de pedido real para QA.

Backup SQLite consistente com integridade ok, 96.620.544 bytes e 14 operadores. Dry run confirmou ausência de exclusão de índices e adição somente dos índices by_order/by_storage da nova tabela. Ativação exclusivamente em http://127.0.0.1:3210, sem codegen, configuração de serviço externo ou migração de pedidos. As provas ficam em activation402/: backup-proof.json, dry-run-proof.json, activation-proof.json, data-proof.json e logs. A verificação compara os 14 operadores e 51 documentos de negócio com o backup e exige igualdade/integridade ok.

Fechamento obrigatório com npm run guard:all, prova em qa402/guard.log, e auditoria do diff frente ao snapshot anterior à tarefa em qa402/scope-proof.json. Contrato/baseline anteriores, fontes e screenshot foram preservados antes da edição. Arquivos protegidos, HEAD, branch e staging devem permanecer iguais; sem staging, commit ou push. Comunicação externa, push real, HTTPS, domínio, túnel e hospedagem continuam em espera.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa402/ e activation402/.
