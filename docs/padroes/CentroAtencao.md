# Centro de Atenção

DEC-CATALOGO-307, com a tela operacional da DEC-CATALOGO-299 e os padrões DEC-CATALOGO-263/214.

O gerente acessa o Centro de Atenção pelo cabeçalho do Centro de Operações. A tela preserva unidade, escala e Voltar canônicos. O detalhe usa OperationalDialog, com campos e controles internos do sistema.

## Áreas e leitura

| Área | Título no dia | Título na noite |
| --- | --- | --- |
| Catálogo | Oliva #685c20 | #e5d797 |
| Pedidos e atendimento | Terracota #9c452d | #f3c4a2 |
| Produção e estoque | Verde oliva #465b35 | #bbd4a5 |
| Financeiro e caixa | Ocre #806021 | #e5c782 |
| Acessos e sistema | Grafite #4f534a | #d8d1c5 |

As cores identificam os setores somente no título e no ícone. A prioridade aparece por escrito: Bloqueia a operação, Decisão do gerente ou Conferência. A visão geral traz até três grupos de cada área; Ver todas abre a área com paginação de vinte grupos. Assim uma área volumosa não oculta as demais. Os contadores consideram o conjunto filtrado completo.

Situações: Abertas, Em análise e Histórico. Busca por título/problema e seletor de área ficam visíveis; tipo, colaborador, período e unidade ficam em Filtros. Filtros e troca de situação reiniciam a página. Período usa o dia local de Manaus; no histórico usa a atualização do registro. Toques têm pelo menos 44 px. Superfícies neutras, Poppins, bordas finas e CTA canônico preservam o DNA.

## Fontes e ações

- Catálogo: condições automáticas do cadastro/preços/fotos/volumes/disponibilidade/personalização, com problemas do mesmo produto agrupados e acompanhamento individual. O editor canônico registra a análise antes de salvar; depois o servidor confere que a condição deixou de existir antes de resolver. Falha de verificação conserva a pendência.
- Conferências documentais: apontamentos fornecidos pelo usuário exigem uma decisão escrita do gerente. A decisão encerra a conferência e fica auditada; não cria produto nem inventa preço, volume ou disponibilidade. As condições comerciais automáticas continuam independentes.
- PIN: consultas respeitam unidade e perfil; Aprovar/Recusar usam as funções de acesso existentes. Nenhum hash de PIN ou credencial é retornado ao painel. Solicitações encerradas aparecem no histórico; PIN não tem resolução genérica nem reabertura.
- Apontamentos manuais: o gerente pode registrar nas cinco áreas, editar título/problema, iniciar análise, resolver, cancelar ou apagar da lista. Encerramentos exigem motivo. Apagar arquiva o registro e permite reabertura; não remove produto, pedido, usuário ou evento. Cancelar edição descarta o rascunho.

As fontes automáticas integradas atualmente são catálogo e PIN. Pedidos, produção e financeiro recebem apontamentos manuais; novas condições automáticas precisam de fonte e decisão próprias. A tela não insere os dados fictícios da proposta.

## Persistência e acesso

managerIssues armazena a situação por unidade/chave e versão. managerIssueEvents preserva autor, data, motivo e snapshot da informação. Concorrência rejeita gravação com versão antiga. Condição automática que retorna aparece aberta novamente, conservando o encerramento anterior. Todas as consultas e ações validam sessão gerencial e unidade; o catálogo continua restrito à Matriz.

## Validação

Testes cobrem acesso/unidade, ciclo manual, arquivamento, concorrência, filtros/paginação, problemas automáticos, revisão documental, histórico de PIN e sequência registro/correção/verificação do editor. Conferência visual isolada com componentes reais e mutações desabilitadas, em 320 e 360 px, dia/noite; exemplos somente na prévia.
