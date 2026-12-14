# DEC-CATALOGO-416 — Preview mobile e teste acompanhado do #000002

Data: 21/10/2026. Decisões: DEC-CATALOGO-416, 415, 414, 413, 389, 398, 411, 397 e 395 (prefixo DEC-CATALOGO).

## Preview atualizado

Frontend e backend estavam ativos nas portas 5173 e 3210/3211. O anunciante mDNS estava com addresses vazio e erro EINVAL após mudança do endereço Wi-Fi. Reiniciados exclusivamente o processo próprio e o anunciante pelos scripts existentes stop-local-name.ps1/start-local-name.ps1. O novo processo anunciou padaria.local no endereço atual, sem alterar inicialização, DNS da rede, roteador, firewall, certificados, env ou código de produto.

https://padaria.local:5173 retornou HTTP 200 com validação normal do certificado. O módulo servido DispatchReceiptControl.tsx retornou HTTP 200 e contém Conferido, Recebido e Não recebido. A aba criada no navegador do chat carregou a tela de login. A tentativa inicial por localhost falhou por nome do certificado; nenhuma barreira foi ignorada. Usado posteriormente o nome correto com TLS válido.

O usuário confirmou nesta conversa que entrou **pelo celular**, não na aba deste chat. Portanto, a sessão do telefone não está disponível para controle pelo agente. Acompanhamento do teste real depende dos cliques e capturas no aparelho; nenhuma sessão foi extraída ou criada por acesso administrativo.

## Estado real encontrado, sem reiniciar o ciclo

Antes de qualquer ação operacional do agente, a consulta local encontrou no #000002:

- Entregador fictício 02 já escolhido; dispatch assigned.
- Conferido e Não recebido já persistidos.
- Motivo Teste, sem anexos; setor responsável Atendimento, posto Separação.
- Retornar preparo marcado e autorizado; correção ainda não concluída/verificada.
- Conferência versão 11, pending, sem confirmação/liberação atuais.
- Item original da Cozinha, workItem pending, kitchenActive=true e preparationReadyAt ausente.

A pendência está aguardando preparo da Cozinha. Pela regra existente de correctionView, Corrigido somente fica elegível depois do preparo físico, além da autorização já registrada. A orientação de continuação é: concluir o preparo na Cozinha → Corrigido no setor Atendimento/Separação → nova conferência em Prontos → encaminhar. Para validar as mídias, ainda é necessária uma recusa com anexos no ciclo seguinte. Não declarar a recusa atual como teste de mídias, porque mediaCount=0.

Não foram escolhidos entregadores, encaminhados pedidos, registrados recebimentos/recusas, concluídos preparos/correções ou anexadas mídias pelo agente nesta etapa. Nenhum pedido foi reaberto ou migrado novamente. Motivos/mídias reais e mudanças feitas pelo usuário no telefone são tratados como operação do usuário, sem duplicação automática.

## Verificações concluídas e limites

- Backup SQLite consistente anterior ao acompanhamento: 98.439.168 bytes, integrity_check=ok, 14 operadores existentes.
- **55 testes aprovados, zero falhas**: dispatchReceipt (7), reasonMedia (22), DispatchReceiptControl (6) e OrderConferenceActions (20). Cobrem a sequência, recusa/correção/reconferência, autorização, validação por texto/áudio, mídia privada, escolhas e apresentações dia/noite em dados isolados.
- Nenhum arquivo de produto alterado. npm run guard:all e prova de escopo ao fechamento verificam o contrato documental e preservação das alterações anteriores; sem staging, commit ou push Git.
- O teste físico completo do #000002, captura no aparelho e inspeção de ambos os temas ainda estão pendentes. A cobertura automatizada e a resposta HTTP não comprovam essas ações físicas.

Evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa416: before.json e cópias before/, backup-before.sqlite3/backup-proof.json, order-before.json, order-details-before.json, preview-module-proof.json, tests.json/tests.log, guard.log e scope-proof.json. Backups e credenciais não são publicados no repositório.
