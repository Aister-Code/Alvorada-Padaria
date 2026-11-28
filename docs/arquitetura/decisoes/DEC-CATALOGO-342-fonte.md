# DEC-CATALOGO-342 — Dados permanentes no card e edição normal sem motivo

Status: approved_later. Data de referência do usuário: 13/10/2026.

## Aprovação e fonte verificável

O usuário pediu: “nao ha necessidade de informar o motivo, apenas registrar a alteracao e quem realizou no historico”; “nao ha necessidade de cancelar item, pois jah tem cancelar pedido”; Entrega expandida com endereço; telefone abaixo do nome/horário; pagamento com descrição completa sem expansão; identificação/ícones/telefone permanentes, com apenas Pedido, Entrega e Histórico expansíveis. Anexou C:/Users/aiste/AppData/Local/Temp/codex-clipboard-15c48c2a-837e-4ee7-a873-444f9f389c34.jpg e perguntou se as alterações foram compreendidas.

Foi confirmado um mapa de oito pontos: cabeçalho inteiro/tela cheia; Motivo dispensado na edição normal com histórico; retirar Cancelar item mantendo Cancelar pedido; identificação permanente sem chevron global; Pedido com quantidade e detalhes expansíveis; Entrega com endereço; Pagamento completo permanente; Histórico expansível. A resposta seguinte foi “excelente, nao esqueça de implementar o botao de imprimir no passo apos o aceite”. Essa aprovação da proposta e lembrete autorizam implementar o mapa aprovado, registrar o contrato/linha de base e preservar a impressão existente desde Aceitos. Não autoriza novos canais, privilégios, publicação, instalação ou operações em pedidos reais.

## Escopo aprovado

1. Manter a ficha canônica de pizza/produto em tela cheia, back/título e Ajuda aprovados na DEC341. A foto nova tem SHA256 idêntico à captura anterior da DEC341; HTTP local atual entrega a camada portaled e o cabeçalho canônico em 200/no-cache. Isso não prova o estado carregado no celular. Sem nova variante ou alteração especulativa do cabeçalho sem reprodução verificável.
2. Retirar Motivo da solicitação e aprovação normais da edição comercial. Servidor e UI passam a aceitar texto vazio nesses dois casos, com histórico factual já existente (autor/data/antes/depois). Justificativas antigas permanecem. Cancelamento total autoritativo, recusa, impedimentos, retornos e outros fluxos conservam seus requisitos. A nova decisão substitui somente a obrigação de motivo na edição/aprovação normais prevista na DEC280/DEC340, preservando suas demais regras.
3. Retirar os dois botões Cancelar item do editor; manter Cancelar pedido/menu existente, fechamento sem salvar, quantidade/unidade/kg, configurações, preços e regras existentes. Não inventar ícone ou controle substituto. Não remover histórico/API antiga de retirada parcial nem criar aprovação automática.
4. Nome/horário/ícones e telefone disponível ficam permanentes. A última orientação do usuário limita expansores a Pedido, Entrega e Histórico; portanto não há chevron global ou telefone oculto num quarto expansor. Preservar chat nativo e seus alertas, ações de três pontos e impressora autorizada.
5. Pedido mostra quantidade; só ao expandir carrega itens/especificações/adicionais/retiradas/observações. Entrega expandida mostra logradouro/número/bairro/complemento/referência registrados, sem repetir nome/telefone. Histórico mantém fatos realizados/etapa atual/próxima prevista e autores/alterações. Reutilizar componentes canônicos e leituras lazy.
6. Pagamento completo fica visível com método, contexto/local de cobrança somente quando comprovado e troco registrado. Forma escolhida não é prova de recebimento. Campos ausentes permanecem desconhecidos; não inventar Sem troco, valor pago, local na mesa ou estado Pago. Preservar fatos e controles financeiros já autorizados.
7. Ampliar apenas a projeção leve OrderCardSummary/operationalCardSummary já usada nas filas autorizadas: phone opcional e payment opcional factual. Reutilizar dados já lidos; nenhum recibo completo/consulta nova por todos os cards. Endereço e detalhes continuam lazy. Preservar filtros de unidade/setor/ordens próprias e permissões existentes.
8. Abranger os consumidores internos elegíveis de Delivery, Balcão, Mesas, Produção, Conferência, Cestinhas, Entregas e Caixa conforme seus gates atuais. Cliente/cardápio público, auth, PINs, schema, gerados, envio real de chat e ações físicas permanecem protegidos. Não transformar a retirada do expansor global em montagem eager de ações/detalhes em todas as linhas.
9. Impressora após aceite, antes do chat, no card permanente e etapas seguintes autorizadas; recebidos/cancelados/público excluídos. Reutilizar ProductionPrintControl, ficha 80mm, validação de revisão/versão, recibo/idempotência/auditoria da DEC341/ERP336. Imprimir não assume nem confirma preparo/conferência e não renova ciência da tarefa.

## Evidência local anterior

- OrderChanges.tsx:254/264/510 exige motivo na UI; changes.ts:113–118/449/981 exige no request/decide. Os eventos/snapshots já guardam ator/hora/before/after. Botões Cancelar item existem em OrderChanges.tsx:373/499; Cancelar pedido mantém cancelAll autoritativo.
- OrderCardContracts.ts:4–11 ainda não projeta telefone ou pagamento. customerSource em orderCardHelpers.ts já lê contact.phone/clienteTelefoneSnapshot, mas a projeção o descarta. Os DTOs reutilizam esse validator; extensão opcional não precisa schema ou codegen.
- OrderSummaryCard.tsx:72–125 ainda usa header clicável/chevron global/expandedContent. OrderTracking.tsx:944–972 usa seções lazy, mas entrega repete Seus dados e pagamento exige expansão.
- CheckoutReviewSummary.tsx já contém endereço e descrição/troco canônicos. Dispatch já fornece destino/telefone/pagamento; FinanceQueue possui fatos financeiros próprios. Preservar esses contratos e permissões.

Sem staging, commit, push, novos usuários/credenciais, dados reais ou HTTPS. Validar tipos/lint/casos materiais, regressão público/fluxo/permissões, layout dia/noite e guard:all; ativação somente local após cópias verificáveis. Comunicar etapas concluídas.

## Complemento técnico dentro do item 8 aprovado

OrderActionsMenu.tsx é o controle canônico de três pontos. Ele consulta changes.detail e returns.availability ao montar. Com o cabeçalho permanente de todos os cards aprovado, o mesmo ícone precisa ficar disponível sem multiplicar leituras de detalhes. Os dois arquivos desse controle e teste foram acrescentados antes de qualquer edição, comprovando hashes iguais à linha de base original. As consultas passam a ser ativadas somente com menu/editor/histórico/retorno abertos, preservando ações, permissões e auditoria. Os 1421 registros anteriores da linha de base permanecem intactos; só contrato/protegidos/integridade foram atualizados. Sem novo controle ou fluxo.

Os controles canônicos BasketControl e PaymentControl contêm seus próprios expansores de histórico/progresso. Complemento técnico do mesmo item8: permitir ocultar apresentação repetida e expor o histórico já autorizado dentro do único Histórico do card, mantendo controles, transações e defaults de outros consumidores. Dois arquivos acrescentados antes de editar, hashes intactos à linha original e 1421 registros preservados. Testes físicos das cestinhas e do financeiro permanecem em baskets.test.tsx e finance.test.tsx já permitidos. Nenhuma nova regra/consulta para listas inteiras.
