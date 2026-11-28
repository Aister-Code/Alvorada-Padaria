# DEC-CATALOGO-416 — Teste autorizado do pedido #000002 no preview mobile

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “agora vamos testar o pedido #000002: escolher o entregador em Prontos, encaminhar e seguir por Conferido → Não recebido, com motivo, mídias, correção e nova conferência, dia e noite. atualze o preview mobile”.

Esta solicitação autoriza testar o ciclo no #000002, após a regularização de DEC415. Para este teste específico, substitui a restrição anterior de não simular a escolha/recusa em pedidos reais. Não autoriza alterar os demais pedidos, operadores, credenciais, permissões ou fatos financeiros, nem criar uma sessão por acesso administrativo ou forjar identidade de operador.

## Alcance e fontes locais

- Atualizar/reabrir o preview mobile existente e conferir frontend/backend. Reutilizar o anunciante padaria.local de DEC398 e o HTTPS já configurado; reiniciar serviço próprio se necessário, preservando DNS da rede, roteador, firewall, certificados, env e configurações privadas. Não ignorar barreiras de certificado.
- Verificar o estado atual e fazer backup consistente antes de ações operacionais. Executar a escolha em Prontos e o novo encaminhamento pelos controles canônicos, somente com sessão legítima e autorização existente. Conferido registra somente a conferência do entregador; Não recebido abre motivo, mídias e setor responsável, com validações de DEC414/411/397.
- Motivo e mídias do teste devem ser identificados claramente como teste autorizado, sem representar um defeito real constatado ou reutilizar dados privados de outros pedidos. Nenhuma mídia real ou motivo foi fornecido nesta mensagem. Captura física exige participação do usuário quando a interface não dispõe de dispositivo ou permissão.
- Preservar autorização gerencial do retorno, Correções → Corrigido → nova conferência e encaminhamento. Nenhuma API administrativa deve simular posse do entregador ou cumprimento físico do preparo/correção. Se o preview estiver sem autenticação, solicitar que o usuário entre por seu login normal; não extrair sessões, descobrir PINs ou redefinir contas para testar.
- Conferir as apresentações dia/noite sem duplicar fatos físicos apenas para trocar o tema. Registrar cada passo efetivamente executado e separar cobertura automatizada, conferência no preview e captura no celular físico. Quando depender de login, câmera/microfone ou confirmação física, documentar o ponto exato e continuar as verificações independentes.

Fontes: DEC-CATALOGO-415-fonte.md, DEC-CATALOGO-414-fonte.md, DEC-CATALOGO-413-fonte.md, DEC-CATALOGO-389-fonte.md, DEC-CATALOGO-398-fonte.md, DEC-CATALOGO-411-fonte.md, DEC-CATALOGO-397-fonte.md e DEC-CATALOGO-395-fonte.md; ServiceJourneyQueue/OrderConferencePrimary, CourierAssignment, DispatchReceiptControl e OrderCorrectionActions; scripts/preview/start-local-name.ps1 e stop-local-name.ps1.

## Validação e preservação

Baseline antes de alterações, evidências externas em %LOCALAPPDATA%/AlvoradaERP/qa416, diagnóstico do nome/HTTPS/proxy, estado do #000002 e comparação dos demais pedidos/operadores. Regressões dirigidas quando úteis e npm run guard:all ao concluir alterações. Sem staging, commit, push, mensagens externas ou alterações de produto fora do contrato.
