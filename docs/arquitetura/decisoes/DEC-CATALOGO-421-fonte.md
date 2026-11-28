# DEC-CATALOGO-421 — Pendências, correção e mensagem enxutas

Status: approved_later. Data: 21/10/2026.

## Fonte humana verificável

Nesta conversa, após a prévia numerada com pendência resumida, histórico pelos três pontos e envio com destinatário/motivos/mídias, o usuário aprovou: “excelente, implemente. obs o campo de escrever o texto da mensagem deve ter o contorno suave”.

A solicitação que originou a prévia estabelece: “apenas escrever a corrigir: o que falta”; “quem age nao precisa”; o retorno deve dirigir-se a quem realizou a tarefa, mostrando seu substituto quando indisponível e oferecendo a escolha ao remetente quando houver mais de um; motivos prováveis assinaláveis e “Outro” para texto/mídias; disposição de mídias junto à mensagem; “atualizacoes pode entrar em um menu tres pontos em cada pendencia, mas como um historico”, reutilizando o histórico configurado, com acesso simples e sem busca.

Apresentações locais aprovadas, em `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/`:

- `pendencias-enxutas-historico.html`, SHA-256 `9ec11070a9396ff5c5aac8dfca5607de6e7b92f04d4061db28ece22240a24263`.
- `enviar-correcao-mensagem.html`, SHA-256 `459eb9f3ec14331c64db42b7f718b40a226151c1a3c5e3b8880b1f7ddd87bd02`.

## Complemento humano: disponibilidade

Foi informado ao usuário que o sistema possui autoria e postos, mas não presença/substituição. À pergunta “Como o sistema deve identificar a indisponibilidade e quem substitui o responsável pela tarefa?”, foi proposta a opção “Gerência registra disponível/indisponível e substitutos por posto; o envio usa esse cadastro”. O usuário respondeu: “inicialmente o que vc sugeriu na opcao 1, apos ativar a folha de ponto, pelo ponto”.

Portanto, nesta fase, a disponibilidade para correção e os substitutos por posto são definidos explicitamente pela gerência, com revisão e auditoria. Cadastro ativo, conexão ou sessão não são prova de presença. Sem configuração verificável ou responsável factual, não inventar um destinatário. A futura integração com o ponto não está ativa nem autorizada para execução neste lote.

## Escopo autorizado

- Usar nos avisos o cliente antes do protocolo factual; agrupar pelo vínculo tipado, com “A corrigir: motivo”, sem repetir setor/responsável/contagem de atualizações. Retirar sino redundante. Preservar pendências impeditivas, falhas e a ciência admitida pelo servidor.
- Menu canônico de três pontos abre o histórico existente do pedido vinculado, sem busca nem criação de outro histórico. Abrir histórico não registra ciência, não resolve pendência e não modifica pedido.
- Preservar a autoria da tarefa específica. Direcionar a correção ao autor disponível ou aos substitutos habilitados daquele posto, revalidando no servidor no momento da escrita. Uma opção válida é automática; várias exigem escolha explícita. Não ampliar funções ou permissões.
- Registrar disponibilidade/substitutos gerenciais por operador/posto/unidade, com versão, autoria, idempotência e auditoria; a ausência de configuração exige indicação da gerência. Conservar fatos legados e autorizadores atuais.
- Oferecer motivos rápidos conforme a tarefa e “Outro”. A seleção produz texto legível do motivo, mantendo as validações existentes de texto/áudio, limites de anexos, acesso privado, nomes cliente/pedido e câmera/vídeo até 60 s.
- Dispor campo e mídias no mesmo compositor canônico, com contorno suave, foco acessível e CTA visível com o teclado pelo diálogo existente. Reutilizar SelectionSquare/CatalogChoiceMarker; não criar variantes de marcador.
- “A corrigir” substitui “Em correção” na apresentação de correções. Preservar autorização de retorno, Corrigido e nova conferência sem concluir recebimento automaticamente.
- Aplicar aos componentes equivalentes, dia/noite, sem antecipar validação dos demais checkpoints ou mudar regras comerciais, financeiras, credenciais ou pedidos reais.
- Testes isolados, build, guard:all e atualização do preview local existente são autorizados. Sem staging, commit, push, autenticação substituta ou operação de pedido real.

## Fontes locais de implementação

DEC-CATALOGO-420/414/409; AdministrativeArrivalNotice/Placement, OperationalActionsMenu, OrderDetail/OrderConferenceHistory, OperationalReasonField/ReasonMedia, DispatchReceiptControl, ConferenceConfirmation, OrderCorrectionActions, productionAssignments e fatos de preparação/conferência, contratos e mutações de correção/recusa, guards e linha de base do repositório.
