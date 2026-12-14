# DEC-CATALOGO-564 — Identidade e ação de troca do entregador

Aprovação do usuário na conversa. “com ctza, ajuste isso.” A resposta aprovada propôs exibir “Entregador atual: Entregador 01” com “Trocar entregador” ao lado.

A captura `codex-clipboard-952f3ca4-cf98-4f8c-a011-5a514faeefd6.jpg`, SHA-256 `D65A117204EC76C6565671626693C54A10C3BB264E8F79976AD31F3DCB671F6D`, mostra o diálogo Entregador com o controle de troca representado só por um lápis e sem a identidade atribuída.

1. No diálogo Entregador do pedido, mostrar o rótulo **Entregador atual** e o nome atribuído, com a ação textual **Trocar entregador** ao lado quando disponível. Permitir a quebra de linha em telas estreitas.
2. Reutilizar o botão canônico e o seletor existente. Preservar disponibilidade, autorização, troca, confirmação e demais usos do controle.
3. O pino junto ao endereço foi solicitado como sugestão separada de apresentação. Esta decisão cobre somente a identidade e a ação de troca no diálogo do entregador.

## Correção do botão Trocar entregador

Na conferência, o usuário relatou “qndo clica em alterar entregador nao abre as opcoes, pq?”. A captura `codex-clipboard-8e31a91e-37ea-40b4-8120-f9827375fb81.jpg` (SHA-256 `11577996A64A9D2D6A1EFB22F5397BB3A1F32B8AF8E5078F172AE4D5F6059ABF`) mostra o pedido com Entregador 01 já atribuído. A consulta local encontrou apenas esse entregador no período vigente. O botão reutilizava o atalho de seleção única e enviava a atribuição do mesmo entregador sem abrir o seletor.

O botão **Trocar entregador** do diálogo abre o seletor aprovado. O vínculo só muda após a escolha de outro entregador elegível. Identificar o atual pelo ID e informar quando não há substituto no período. A escolha automática para novos encaminhamentos, definida na DEC-CATALOGO-382, e os demais usos do controle seguem suas regras atuais.

O usuário pediu também “um lapis ao lado do nome do entregador, fica um atalho mais rapido para o gerente e quem mais tiver autorizacao.” No cartão de entrega, o lápis canônico abre o mesmo seletor diretamente, junto do nome já exibido, nos casos em que a troca está autorizada antes da saída.
