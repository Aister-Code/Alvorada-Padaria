# DEC-CATALOGO-432 — Tela principal para conferência

## 432.01 — Cabeçalho

Marca canônica de 44 px e identificação preservadas. O perfil possui chevron com preferências, avisos do aparelho e saída; o menu geral conserva ajuda, saúde e histórico/central. Cardápio público reutiliza compartilhamento e sua permissão original. Agenda, sino e troca de funções deixam de ser ícones isolados na principal. Os consumidores operacionais do menu completo conservam seus acessos.

## 432.02 — Rodapé e contadores

Pedidos, PDV, Caixa, Agenda, Estoque, Clientes e Gestão são apresentados conforme o perfil autorizado. Gestão abre área própria com Usuários e configuração administrativa do Cardápio; consultas administrativas ficam em suas opções. Produção e Separação continuam disponíveis nas opções de Pedidos e nas filas de trabalho dos perfis correspondentes. O acesso legado de Delivery da Filial é preservado nas opções.

Somente Pedidos e Agenda exibem números no rodapé. Pedidos conta registros distintos visíveis ao operador na unidade, incluindo concluídos e excluindo cancelados; não soma itens nem conta novamente a aceitação de um pedido. Agenda percorre a consulta privada paginada do escopo/período configurado e exclui concluídos/cancelados. Quantidade desconhecida não vira zero. Um orçamento de leitura atingido produz limite inferior explícito com `+`.

O total fica neutro; a quantidade separada de novidades recebe azul e pulso respeitando redução de movimento. Uma alteração conta uma novidade por registro, inclusive com total estável. O histórico inicial estabelece a linha de leitura sem emitir chegada em massa. A observação local é isolada por operador/unidade e, na Agenda, período/escopo; é persistida no aparelho e não envia credenciais ao armazenamento. Ao clicar no módulo, somente as revisões capturadas naquele clique deixam de ser novas. Isso não conclui tarefas, não dá ciência administrativa e não marca conversas como lidas.

## 432.03 — Avisos do atendimento

Mensagens e A corrigir ficam antes dos setores. As conversas abrem o chat canônico com suas mídias; o contador representa conversas pendentes. Uma falha dessa leitura fica isolada, mantém quantidade desconhecida e preserva correções e autorização. Não há pop-up de chat repetindo a apresentação da principal; a sinalização existente nas outras telas é mantida.

A autorização canônica é reposicionada para a área principal e continua disponível nas outras telas e nos modais. Sua consulta, decisão, vibração e configuração sonora são reutilizadas, sem duplicar emissão. Abrir não decide. Autorizações de cancelamento e devolução conservam os avisos e handlers canônicos próprios, sem o contador espelhado no rodapé ou no sino. As configurações dos alertas permanecem no perfil, evitando repeti-las no cartão principal.

Correções usam os registros reais, cliente/pedido/setor e histórico já existentes. Impedimento de conferência em correção continua visível mesmo antes de existir uma tarefa espelhada; quando ambos existem, o acesso é agrupado sem duplicar o pedido. O quadro administrativo deixa os setores e permanece em Gestão. O estado ilustrativo “Atendimento aberto” foi omitido conforme a resposta humana, sem criar controle de funcionamento.

## Verificações e evidências

- 153 cenários distintos verificados em 14 arquivos. A rodada conjunta teve 149 aprovações e um timeout de fixture paginada durante carga de build. O teste de 62 compromissos recebeu orçamento específico de 15 s e seus três cenários passaram isoladamente; não houve redução de asserções. Foram acrescentadas duas verificações de impedimento/tarefa espelhada e uma de falha isolada de mensagens. Últimas rodadas afetadas: 56 cenários de avisos/rodapé e seis do resumo operacional aprovados. Logs externos em `qa432/tests-final.log`, `tests-navigation-rerun.log`, `tests-notices-rerun.log` e `tests-overview-final.log`.
- Build inclui TypeScript; registro definitivo em `qa432/build-frozen.log`. Lint e formatação dos arquivos da tarefa registrados nos logs finais correspondentes. Guard obrigatório `npm run guard:all` e prova de escopo registrados em `qa432/guard-final.log` e `scope-proof.json`.
- Componentes reais, com transporte de demonstração bloqueando gravações, em `.codex/qa/432-mobile.html`. Revisão de dia/noite, Lista/Grade, 320/390 px, sete destinos, menus, avisos, total versus novidades e reconhecimento sem alterar total. A imagem de conferência contém dados demonstrativos.
- Novas consultas `dashboard/navigation:orders` e `dashboard/navigation:agenda` aplicadas somente ao backend local já em execução, `127.0.0.1:3210`, sem reiniciá-lo. CLI com geração de código desativada; a tipagem é verificada pelo build do projeto. Validação local do endpoint com credencial fictícia de 64 caracteres confirmou recusa por autenticação. Nenhuma consulta autenticada real, alteração de pedidos, tarefas, pagamentos, câmera ou envio de mensagem foi realizada em QA.
- Baseline original, contrato anterior e logs em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa432`. Auditoria compara os hashes com `before.json`, além do baseline obrigatório do contrato. Branch/HEAD e staging preservados; o fechamento deve ser confirmado pelo guard e pela prova de escopo.

## Próximo checkpoint — Agenda

O usuário pediu validação por setor e numeração antes de seguir. Próxima fase reservada: DEC-CATALOGO-433, após a conferência da principal. Escopo já solicitado: menu de três pontos para editar, finalizar e devolver; devolução ao criador com motivo, conforme resposta humana; compromissos empresariais e pessoais; encomendas vinculadas à Agenda empresarial. Esse fluxo adicional não foi implementado nesta fase. As ações existentes da Agenda foram preservadas.

Decisões usadas: DEC-CATALOGO-432, DEC-CATALOGO-431, DEC-CATALOGO-429, DEC-CATALOGO-428, DEC-CATALOGO-427 e DEC-CATALOGO-422. Sem staging, commit ou push de Git.
