# DEC-CATALOGO-524 — impressão central no caixa

Fonte humana verificável: conversa local de 31/10/2026, após o fechamento da DEC523. O usuário identificou a impressora física Elgin i9 no screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-f1b4a8a5-2b5a-4dd7-b772-71ac2cda2e49.jpg`, informou que ficará no caixa e pediu configuração preparada para desktop e mobile.

A proposta apresentada e aprovada contém: estação de impressão no computador Windows do caixa; uma fila compartilhada por unidade; conexão inicial pelo driver Windows/USB, permitindo impressora de rede instalada no Windows se a interface física for confirmada; perfil Elgin i9 e papel de 80 mm. Não presumir portas não visíveis na fotografia. O driver já é a base da configuração existente em Empresa e impressão. O serviço usa a impressora explicitamente vinculada, sem expor porta local ao celular ou exigir instalação de driver nos celulares.

O usuário pediu a prévia de um pedido com R$ 50,00 de pagamento parcial e orientação para lanchonetes/padarias. A proposta visual verificável está em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/impressao-conferencia-parcial.html`. O total ilustrativo é R$ 120,00 e o saldo R$ 70,00; esses números não são fonte comercial nem podem alimentar pedidos reais.

Proposta aprovada: ficha → menu único de três pontos → Imprimir → Pedido para conferência, Recibo de pagamento ou Imprimir ambos. Conferência contém apenas itens ativos, quantidades destacadas, opções/personalizações, observações, total, valores recebidos e saldo. Recibo comprova recebimento efetivamente registrado, inclusive parcial, com valor daquela operação, forma, data, operador, acumulado e saldo. Múltiplos recebimentos são distinguíveis; nunca atribuir quitação a um recebimento parcial. Após registrar recebimento, oferecer Imprimir recibo na confirmação existente, preservando a volta à origem e o fluxo financeiro. Sem obrigar prévia adicional a cada impressão.

Autorização literal final: “implemente totalmente, em todos os elegiveis. inclusive liste os elegiveis e ao fical colocque um check aqui na lista de todos os implemnetados para conferencia”.

Regras: manter permissões, unidade e responsabilidade; não adiantar preparo, serviço, pagamento ou encerramento ao imprimir; não inserir conteúdo financeiro em ficha de produção; preservar a impressão de cozinha nos locais próprios. Documentos emitidos são snapshots imutáveis; tentativas, envio, falhas e reimpressões ficam no histórico recente primeiro. Duplo toque/repetição de transporte não cria duas solicitações. Estação desconectada mantém fila pendente. Tentativa cujo resultado seja incerto exige verificação antes de nova impressão, evitando repetir papel após perda da confirmação. O estado enviado ao spooler nunca é anunciado como confirmação física de papel impresso.

Implementar modelos, APIs, componentes canônicos, perfil, fila, agente Windows, preparação de instalação e testes. Não instalar driver, criar vínculo real, emitir recibos comerciais, imprimir papel, alterar serviços do computador, fazer staging, commit ou push durante esta tarefa. Conexão, margem, alimentação e corte dependem da homologação física na empresa.

Fontes técnicas primárias consultadas:

- https://elgindevelopercommunity.github.io/group___m1.html — integração Elgin i9.
- https://d2u2qhufg0q9tn.cloudfront.net/assets/arquivos/imgCard_3969ab8d-70ab-4b53-ac90-d84cc55ddd70_Guia%20r%C3%A1pido%20i9.pdf — instalação do driver e configuração Ethernet conforme variante.
- https://learn.microsoft.com/en-us/dotnet/api/system.drawing.printing.printdocument — impressão pelo driver Windows.
- https://docs.convex.dev/http-api/ — comunicação autenticada da estação com funções da aplicação.
- https://help.loyverse.com/br/help/how-print-bill — distinção entre conta para conferência e recibo, com acesso pelo menu do pedido.

Base preservada: contrato e baseline da DEC523 copiados antes de qualquer edição para `qa-impressao-caixa-524/contract-before-task.yaml` e `baseline-before-task.json` na pasta externa desta conversa. A árvore suja anterior foi registrada separadamente em `worktree-before-task.json`. Novo contrato e baseline capturados antes das alterações funcionais.

Detalhamento técnico dentro da autorização integral: incluído somente `OrderActionsMenu.tsx` para persistir o seletor de impressão fora do menu que fecha e retornar diretamente à ficha após solicitar. A emenda preservou todos os hashes originais das entradas, HEAD e horário de captura, sem nova captura dos arquivos funcionais já alterados. Controles e justificativa preservados em `contract-before-menu-amendment.yaml`, `baseline-before-menu-amendment.json` e `menu-amendment.json` nas evidências externas.
