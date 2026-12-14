# DEC-CATALOGO-626 — Fidelidade visual e conferência unificada em Prontos

## Aprovação e fontes

Usuário: “Aprovado, pode usar a DEC-CATALOGO-626, atualizar o contrato e corrigir Prontos exatamente conforme o Visualize. Valide também o pedido sem conferente, compare as duas fichas com o aprovado e atualize o mobile pra eu conferir no Redmi.”

- Referência aprovada: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/prontos-referencia-aprovada-recolhida-expandida.html, SHA-256 550147C57144CE80986E61883242B8252B77D2539F8610EE0A88FDA6EF012001.
- Prints atuais e aprovados anexados pelo usuário: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0a542d83-0528-46d1-a608-244f2f029863.jpg; codex-clipboard-31eb3df9-be54-44ce-a3de-02ae357d56e4.png; codex-clipboard-db05f781-0cdc-4baa-867a-aab4887823ef.jpg; codex-clipboard-37129230-de75-4a48-b03d-22f36a572288.png, no mesmo diretório.
- Lista reaprovada na conversa: normalizar proporções e espaçamentos, selo pequeno sem ícone na linha do atendente, cabeçalho de itens alinhado, conferência sem CTAs intermediários, Adicionar itens/Liberar para entrega na mesma linha e Avisar cliente/Entrega/Histórico na mesma linha.
- convex/operations/paperPreparation.ts: controle canônico de versões, assinaturas, recebedor, itens conferidos, liberação e auditoria.
- src/pages/operations/OrderConferenceBoard.tsx: caminho alternativo anterior de conferência, a ser substituído somente na apresentação mobile de Prontos.

## Escopo

- Usar os componentes canônicos e as medidas do Visualize nas duas fichas de Prontos, preservando os três fundos, o contorno de 3 px, margens alinhadas, contato e seletor únicos, valores e dados reais.
- Unificar o caminho mobile para pedidos legados já preparados e para pedidos enviados pelo preparo. Não exibir Receber para conferir ou Conferir para entrega como CTAs adicionais.
- O primeiro item assinalado por um responsável autorizado, quando não há conferente, registra o responsável e o item atomicamente. Nenhuma conferência é assumida ao abrir a ficha. Não transferir a autoria de outro responsável implicitamente.
- Preservar concorrência, versões, assinaturas, trilha de auditoria e bloqueios de pedido alterado, falta de entregador, problema, troco e saída. Não alterar o preparo ou horários de pedidos legados.
- Comparar a renderização real com a referência no mesmo tema, largura e dados, incluindo sem conferente e o caminho legado; executar TypeScript, testes relevantes e guard:all; atualizar a prévia mobile autorizada.

## Refinamento visual aprovado em 18/11/2026

Usuário: “o a conferir pode ficar abaixo do pedido”; após a proposta revisada e a confirmação de que os itens usam 17 px com entrelinha de 21 px, aprovou: “aprovado, pode implementar”.

- Fonte visual deste refinamento: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/prontos-padrao-em-preparo-revisado.html, SHA-256 44B1BAA6E8CA93853AF8B6517AA6FCB8FA1C2515B8DF5E5B77E330D8503ED36A.
- Esta fonte prevalece sobre a posição do status e a tipografia da referência anterior. Usar Poppins, nome 19 px, metadados 11 px, endereço 13 px, itens e personalizações 17 px/21 px, contador 12 px e total 15 px, respeitando a escala de texto.
- Posicionar o status compacto abaixo da linha do pedido, alinhado à margem esquerda. Retirar a margem negativa do atendente; preservar três fundos, contorno de 3 px e recuo de 12 px.
- Reservar 18 px para a motinha, 8 px de recuo, texto central e espaço independente para a seta no seletor canônico. Em larguras abaixo de 359 px, colocar o seletor abaixo do título e contador para evitar compressão.
- Manter Adicionar itens/Liberar para entrega e o rodapé aprovados. Não exibir botão adicional Receber para conferir na ficha. Preservar a confirmação explícita de troca de conferente para gerente autorizado, sem assumir conferência ao abrir ou transferir autoria implicitamente.

## Correção da abertura expandida em 18/11/2026

- Evidência: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-d57ecd6a-5423-4b24-b907-c525d3ab04a7.jpg e relato do usuário: “a tale expandida exibe essa mensagem e nao abre”.
- PaperPreparationChecklist.tsx reutilizava o escopo com readyHandoff na consulta operations/cashHandoff:detail. O validador de convex/operations/cashHandoff.ts aceita somente credential, unit e order. Corrigir o cliente para encaminhar readyHandoff somente às operações de paperPreparation, preservando as consultas e os controles do Caixa.
- Validar os argumentos exatos de cada consulta, a expansão sem escrita automática, a conferência sem responsável e a preservação do Visualize aprovado. Nenhuma alteração de cálculo, autorização ou dado do pedido.

## Conferência unificada e operador no menu — refinamento aprovado

Usuário: “Aprovado, pode implementar Prontos conforme o Visualize, com o operador nos três pontos e A conferir com o contador no mesmo campo. Valide e atualize o mobile pra eu conferir no Redmi.”

- Fonte: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/prontos-conferencia-unificada-operador-menu.html, SHA-256 1158DC04345E258FA31EFCBD30F32504A342E903131095796405B97A7D754A44.
- Esta fonte substitui a posição anterior do operador e do status, e o cabeçalho Itens do pedido em Prontos. Manter a identidade, cliente, WhatsApp único, endereço, financeiro, três fundos, contorno de 3 px, tipografia e seletor de entregador aprovados.
- Operador do pedido disponível no menu de três pontos com os dados reais do registro, reutilizando a identidade canônica. Não duplicar na ficha nem modificar autoria ou permissões.
- Na recolhida, reunir status e contador no campo do resumo junto ao pagamento. Na expandida, usar esse mesmo campo no lugar do título dos itens e do contador separado, ao lado do seletor. Mostrar A conferir · 0 de N, Conferido · N de N após a conferência efetiva e o estado logístico real após liberar.
- Mostrar somente a duração no timer de Prontos, sem a palavra pronto. Preservar tempo real, cores e acesso ao andamento.
- Consultar o progresso real também na recolhida sem registrar conferência ao abrir. Manter o argumento readyHandoff restrito a paperPreparation, os bloqueios de Caixa, versões, assinaturas e a confirmação explícita para assumir outro responsável.
- Comparar ambas as fichas com esta fonte; validar abertura, contador, operador no menu, pedido sem conferente e bloqueios, TypeScript e guard:all antes de atualizar a prévia mobile.

## Remoção da divisória abaixo do Total — ajuste aprovado

Usuário: “Isso, pode remover apenas essa linha abaixo do Total e atualizar o mobile pra eu conferir no Redmi.”

- Remover somente a divisória abaixo do Total em Prontos: acima de Ver mais na recolhida e acima dos botões de apoio na expandida. O contraste do fundo financeiro e os botões permanecem como separação visual.
- Preservar as demais divisórias, fundos, contorno, margens, tipografia, campos, ações e comportamento aprovados. Este ajuste prevalece apenas sobre a linha correspondente da referência anterior.

## Ver menos minimalista — refinamento aprovado

Usuário: “Aprovado, pode implementar o Ver menos em laranja queimado com a seta pequena, sem fundo nem contorno, conforme o Visualize. Mantenha o restante como está, valide e atualize o mobile pra eu conferir no Redmi.”

- Fonte: C:/Users/aiste/.codex/visualizations/2026/11/13/01a1d6ed-b71c-7243-98e6-fbb9babd6399/prontos-ver-menos-minimalista.html, SHA-256 8D0BBB54323014D0B8E37D56B8094D1483DA61A4DD8BF93653018F5D200DEC96.
- Somente na ficha expandida de Prontos, manter o controle canônico Ver menos na posição atual, com texto laranja queimado (#a34424 no claro, #f5ae87 no escuro), seta de 12 px e intervalo de 4 px, sem fundo, contorno ou sombra.
- Preservar a área de toque canônica de 44 px, o foco acessível, a fonte, a altura da linha e o comportamento de recolher. Não alterar Ver mais, outras etapas ou os demais elementos da ficha.
