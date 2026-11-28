# DEC-CATALOGO-627 — Retorno ao preparo com pagamento preservado

## Aprovação e evidências

Usuário: “Aprovado, pode usar a DEC-CATALOGO-627, atualizar o contrato e permitir retornar os itens ao preparo antes da saída, preservando pagamento e histórico. Valide e atualize o mobile pra eu conferir no Redmi.”

- Print: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-6b2954ef-afc7-4afd-840d-7759d10d30da.jpg. O menu do pedido mostra Pedir correção, mas não apresenta retorno ao preparo.
- convex/operations/returns.ts, allowedTargets: registro financeiro bloqueia o retorno; applySectorReturn já registra motivo, autor, antes/depois, versão e idempotência.
- src/pages/operations/OrderActionsMenu.tsx: menu e confirmação canônicos de retorno por item e setor.
- Aprovação anterior DEC-CATALOGO-626: preservar apresentação de Prontos, pagamento, conferência e histórico.

## Escopo aprovado

- Permitir ao gerente retornar ao preparo um item preparado de Delivery antes da saída, inclusive quando há pagamento registrado. Reutilizar o menu de três pontos e a confirmação de retorno existentes, com seleção do item e motivo obrigatório.
- A exceção de pagamento exige retorno físico do item escolhido ao seu setor de preparo. Não habilitar retorno administrativo genérico nem desfazer pagamento, venda, troco, repasse ou histórico financeiro.
- Preservar bloqueios de cancelamento, finalização, saída, entrega e serviço já registrados. Validar novamente estado, autorização e assinatura na gravação, incluindo concorrência com a saída.
- Reabrir o preparo somente do item escolhido e invalidar a conferência/liberação para exigir nova conferência antes da entrega. Preservar o preparo dos demais itens e a trilha de auditoria.
- Validar cenário pago, item único e múltiplos itens, permissões, saída concorrente, idempotência, histórico e financeiro intactos; executar TypeScript, testes relevantes e guard:all; atualizar o backend local e o preview mobile.

## Refinamento aprovado — Retornar etapa

Usuário informou que o acesso continuava ausente e solicitou nome genérico para escolher a etapa, sugerindo a anterior primeiro. Após a confirmação do escopo — etapas permitidas, etapa anterior como primeira sugestão, itens, motivo e preservação financeira — aprovou: “exato, implemente”.

- Usar Retornar etapa no início da seção Pedido do menu de Delivery. Para a gerência, manter acesso ao motivo do bloqueio quando o retorno estiver indisponível, em vez de ocultar silenciosamente a opção.
- Oferecer os destinos operacionais já suportados: Em preparo para itens com preparo anterior e Prontos para reabrir a conferência de um pedido liberado antes da saída. Sugerir Em preparo a partir de Prontos e Prontos a partir de Entrega antes da saída. Exibir apenas destinos permitidos pelos fatos reais.
- Não desfazer aceite, registros financeiros ou saída. Etapas que exigiriam desfazer esses fatos não ficam disponíveis. Este refinamento amplia a exceção paga para reabrir a conferência em Prontos antes da saída, com item, motivo, estado e autorização revalidados no servidor.
- Reutilizar menu, diálogo, seletor nativo, controles de setor e histórico canônicos. Preservar as demais funcionalidades e a apresentação da ficha.

## Retorno pago com foto — correção aprovada

Usuário: “Pode corrigir na DEC-CATALOGO-627, atualize o contrato, alinhe a autorização dos anexos e teste o retorno do pedido pago com foto. Depois valide e atualize o mobile pra eu conferir no Redmi.”

- Evidência: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-573624dc-b170-4c05-a04d-57efba86cef0.jpg. O diálogo apresenta foto, motivo e erro genérico ao confirmar.
- Logs locais de 18/11/2026 às 13:04: operations/reasonMedia:prepareUpload falhou com reason_media_unavailable. uploadAccess ainda chamava allowedTargets sem a exceção para retorno pago antes da saída.
- Compartilhar a mesma política de retorno entre disponibilidade, gravação e autorização dos anexos. Preservar autorização da gerência, estado antes da saída, unidade, pedido, autor, propósito, validade, conteúdo e privacidade do arquivo.
- Identificar falha no envio ou validação do anexo na confirmação, mantendo o motivo e a foto disponíveis para tentar novamente. Não efetuar retorno sem a evidência quando o envio falhar.
- Testar reserva, upload HTTP real, confirmação, vínculo no histórico, leitura privada e replay do retorno de pedido pago com foto; testar recusa após saída, sem autorização, com foto de outro pedido e pedido finalizado. Preservar integralmente o pagamento e o preparo dos itens não selecionados.

## Rolagem durante o preenchimento — correção solicitada

Usuário: “a rolagem nao esta acompanhando a evolucao do preenchimento e cliques, ajuste”. Evidência: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-893374cc-a023-428f-81d1-07a726cda2f0.jpg. Após escolher Outro, o teclado está aberto e o campo Mensagem fica parcialmente encoberto pelo rodapé.

- A altura visual do diálogo já acompanha o teclado; a revelação anterior do campo acontece somente no foco. Recalcular após a atualização de layout, redimensionamento/deslocamento do teclado e interações de preenchimento.
- Implementar acompanhamento opcional no diálogo canônico e habilitar somente na confirmação do retorno. Reutilizar o cálculo canônico getCheckoutFieldScrollTop, mantendo o alvo visível na área rolável entre cabeçalho, rodapé e teclado.
- Acompanhar campos, escolhas, prévias de anexos e mensagens de erro sem mover a página de origem, mudar foco, perder texto/foto ou acionar salvamento. Respeitar rolagem manual até a próxima interação explícita e remover observadores ao fechar.
- Preservar layout, botões, permissões, pagamento e histórico. Validar teclado aberto/fechado, Outro, digitação, seletor, anexo, erro, rolagem manual e limpeza de eventos; atualizar o preview mobile.
