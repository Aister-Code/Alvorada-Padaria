# Correção do salvamento — DEC-CATALOGO-411 / DEC-CATALOGO-405

Data: 20/10/2026. Fonte humana: relato de erro ao Salvar e esclarecimento “com foto e texto gravados” nesta conversa.

## Causa confirmada e correção

Leitura dos logs do backend local identificou cinco falhas POST /operations/reason-media com Uncaught TypeError: Can't re-read streaming Blob. O transporte compartilhado lia o Blob de streaming do request por partes e relia o arquivo para assinatura, hash e armazenamento. Blob em memória dos testes anteriores não reproduzia essa restrição. O novo teste simula leitura única e falhou antes da correção (403 em vez de 200).

privateHttp agora materializa o corpo binário uma vez, depois da conferência de tamanho, e decodifica prefixo/metadados por fatias do ArrayBuffer. Materializa o arquivo uma vez para assinatura, hash e armazenamento. Conservaram-se origem, acesso, tipos/tamanhos, assinatura, expiração, vinculação e idempotência; nenhuma regra de autorização, schema ou índice foi alterada.

Identificada também incompatibilidade no vídeo gravado: durationMs era enviado para vídeo, mas validateChatMedia o admite apenas em áudio. reasonMediaApi agora omite esse metadado para foto/vídeo e conserva a duração no rascunho. O teste lê o corpo binário realmente serializado e usa o validador real do servidor; falhou antes em três casos e passou após a correção. Não se afrouxou o servidor para aceitar metadados indevidos.

## Verificações e ativação

- 122 testes passaram em quatro suítes: HTTP privado, mídia operacional backend, API de upload e UI do entregador. regression-final.json: success=true. Testam a regressão de streaming, metadados de vídeo/áudio/foto, acesso privado, assinatura, reintento, conservação da edição e confirmação.
- npm run build, ESLint e Prettier passaram. Mantidos os avisos existentes de bundle/anotações de dependências.
- Ativação exclusivamente local em http://127.0.0.1:3210 conforme DEC405, com backup SQLite consistente de 98.140.160 bytes e integrity_check=ok; dry run e aplicação exit=0; codegen desativado, sem schema/índices excluídos ou migração.
- Auditoria após ativação: 14 operadores e 54 documentos de negócio idênticos ao backup, integrity_check=ok; configuração privada, env e gerados preservados, credencial temporária removida. Evidências backup-proof.json, dry-run-proof.json, activation-proof.json e data-proof.json em %LOCALAPPDATA%/AlvoradaERP/qa411-save.
- Sonda HTTP com IDs deliberadamente inválidos conserva 403 por validação/autorização, sem reserva, armazenamento ou pedido real. Ela comprova a recusa do acesso inválido, não um salvamento completo em pedido real. Não se gravaram pedidos reais para QA.
- npm run guard:all no fechamento, baseline e auditoria integral de allowed_files desde before.json. Contratos/baselines intermediários preservados antes de delimitar o ajuste do servidor descoberto após o esclarecimento humano.

## Limites e proposta visual

A correção foi aplicada ao backend local; o teste físico de nova foto/texto no aparelho do usuário permanece a confirmar. Não se deve confundir a sonda inválida com teste de salvamento real. A ordem visual por setor foi discutida como proposta, sem alterar layout: Pedido/itens primeiro para conferir e receber na entrega; depois dados de apoio e histórico. Nova ordem visual requer decisão própria aprovada.

Decisões utilizadas: DEC-CATALOGO-411 e DEC-CATALOGO-405. Sem commit, push ou staging. Nenhuma mudança em etapa operacional, autorização, schema ou dados de pedidos reais.
