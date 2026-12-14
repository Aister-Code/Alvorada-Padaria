# DEC-CATALOGO-405 — Mídia no problema do Entregador

Data: 20/10/2026. Fontes humanas e alcance em DEC-CATALOGO-405-fonte.md e DEC-CATALOGO-403-fonte.md. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa405 e activation405.

## Causa e correção

A captura do usuário mostra o formulário Registrar problema na linha Entregador. Esse consumidor continuava com textarea e note, sem a integração de mídia dos retornos/conferência. O problema não era certificado, microfone ou configuração do celular.

DispatchPanel agora reutiliza OperationalReasonField, ReasonMediaComposer, ReasonMediaList e useReasonMedia para problema e solução, nos modos dia/noite e em todas as telas que compartilham DispatchControl. O campo canônico recebeu apenas rótulo/ref/foco opcionais, com padrões anteriores preservados, para manter Problema/Solução e a rolagem do teclado. Áudio válido pode substituir texto; foto/vídeo continuam complementares. O formulário mantém a intenção inicial durante atualização reativa, para que uma resposta perdida ao registrar problema não transforme a tentativa seguinte em resolução. Upload e comando reutilizam reserva/operação/revisão, e cancelar descarta as reservas.

As finalidades dispatch_issue/dispatch_solution são independentes dos anexos de retorno/conferência. Autorizadores de despacho foram extraídos sem mudar condições: mesmo papel/unidade/sessão e, no modo delivery, somente o próprio entregador. Resolver continua restrito ao modo atendimento. O servidor valida anexos e os vincula atomicamente ao evento autorizado; IDs de outra finalidade/pedido/unidade/autor, reservas sem envio, duplicatas, expirados e arquivos inválidos são recusados. Ações de atribuição/saída/entrega não aceitam anexos de motivo. Leitura exige vínculo ao evento e a mesma autorização do histórico do despacho, sem URL pública ou credencial na URL.

Campos opcionais conservam registros/clientes anteriores. Problema vigente e histórico exibem anexos privados; resolver limpa a pendência vigente e conserva problema/solução no histórico. O evento guarda texto vazio quando o motivo é só áudio; o resumo usa Motivo em áudio para preservar os bloqueios por problema pendente. Sem mudar retorno gerencial, Corrigido, nova conferência, confirmação de recebimento/saída, atribuição ou financeiro.

## Validação

- 129 testes passaram em quatro arquivos: dispatch backend 35, mídia operacional backend 22, dispatch UI 63 e mídia UI nove. Incluem quatro ações de mídia em dia/noite, áudio sem texto, foto/vídeo sem motivo recusados, limpeza ao cancelar, upload falho, idempotência depois de perda de resposta, autorização do próprio entregador e resolução por atendimento, leitura privada e regressões de retorno/conferência. final-tests.json registra a execução final completa.
- A execução inicial revelou uma expectativa incorreta no novo teste de assinatura inválida: o transporte privado existente retorna 403, não 400. Corrigida somente a expectativa para preservar o contrato de segurança; o conteúdo inválido continua recusado.
- tsc -b, build Vite, tipos adicionais do teste backend e ESLint dos nove arquivos TS/TSX passaram. A primeira invocação adicional de tipos omitiu node em --types; corrigida a montagem do comando, sem alteração de produto. Removido um import de tipo sem uso apontado pelo lint. Permanecem os avisos preexistentes de anotações do Zod e tamanho de chunk no build.
- HTTPS real com CA e nome verificados negociou HTTP/2 e retornou 200 para a página, módulo atualizado de DispatchPanel e proxy backend. A CA permaneceu com fingerprint CB:CE:43:F4:11:62:36:BF:19:D3:76:26:CA:E8:C6:B4:95:FA:44:B4:66:9F:75:DF:6F:6B:0D:CC:B9:16:B1:2A. Não houve bypass TLS nem nova instalação de certificado. live-proof.json comprova o módulo com o composer e finalidade novos.
- Flag DELIVERY_PUSH_ENABLED segue ausente/false, consultada somente por leitura local sem imprimir segredo. Comunicação externa, transcrição, hospedagem, domínio e túnel permanecem em espera. Não foram usados pedidos reais nem microfone físico para QA automático; gravação no celular requer teste do usuário.

## Ativação e preservação

Backup SQLite consistente antes da ativação: 96.620.544 bytes, integrity_check=ok. Dry run e deploy exclusivamente em http://127.0.0.1:3210 concluíram com exit=0. Mudança de schema somente aditiva, por finalidades e campos opcionais dos contratos importados; sem codegen ou migração de registros existentes. Configuração privada, env e arquivos gerados mantiveram hashes; arquivo temporário de credencial removido.

Após ativação, os 14 operadores e 51 documentos de negócio comparados são idênticos ao backup, com integrity_check=ok (activation405/data-proof.json). Preview HTTPS PID 13476 e mDNS/CA continuam existentes. Frontend já atualizado pelo preview, backend atualizado pelo deploy local.

Baseline anterior ao contrato em qa405/before.json (1.752 entradas); baseline operacional do contrato próprio capturada antes de alterações funcionais. Branch feature/m005-caixa e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4 preservados. Somente allowed_files alterados, sem mudança de arquivos protegidos ou staging. Checagem obrigatória final npm run guard:all e formatação em qa405/guard.log e format-check.log. Sem commit ou push.
